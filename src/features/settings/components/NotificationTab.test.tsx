import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import userEvent from "@testing-library/user-event";
import { apiHandlers, renderAt, signIn, signOut } from "@/test/renderApp";

const server = setupServer();
const tab = () => screen.getByRole("tab", { name: "Notifications" });
const openNotifications = async () => {
  await renderAt("/settings");
  await userEvent.click(tab());
};

beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
beforeEach(() => {
  server.use(...apiHandlers());
  signIn();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  signOut();
});
afterAll(() => server.close());

describe("Notification tab", () => {
  it("shows all notification preferences with their current channel states", async () => {
    await openNotifications();

    const switches = await screen.findAllByRole("switch");
    expect(switches).toHaveLength(12);
    expect((screen.getByRole("switch", { name: "Roadmap updates - In-app" }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("switch", { name: "Roadmap updates - Email" }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole("switch", { name: "New openings - In-app" }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole("switch", { name: "New openings - Email" }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText(/Changes save as you make them/)).toBeTruthy();
  });

  it("saves a change to the selected channel and updates its checked state", async () => {
    const patches: unknown[] = [];
    const preferences = {
      ROADMAP_UPDATES: { inAppEnabled: true, emailEnabled: false },
      NEW_OPENINGS: { inAppEnabled: false, emailEnabled: true },
      FEEDBACK_REPLIES: { inAppEnabled: true, emailEnabled: true },
      RESOURCE_LINK_PROBLEMS: { inAppEnabled: false, emailEnabled: false },
      LEARNING_REMINDERS: { inAppEnabled: true, emailEnabled: false },
      STREAK_NUDGES: { inAppEnabled: false, emailEnabled: true },
    };
    server.use(
      http.get("*/me/notification-preferences", () => HttpResponse.json(preferences)),
      http.patch("*/me/notification-preferences/:id", async ({ params, request }) => {
        const body = await request.json() as { inAppEnabled?: boolean; emailEnabled?: boolean };
        patches.push({ id: params.id, body });
        Object.assign(preferences[params.id as keyof typeof preferences], body);
        return HttpResponse.json(preferences);
      }),
    );
    await openNotifications();

    const inApp = await screen.findByRole("switch", { name: "Roadmap updates - In-app" }) as HTMLInputElement;
    await userEvent.click(inApp);

    await waitFor(() => expect(patches).toEqual([
      { id: "ROADMAP_UPDATES", body: { inAppEnabled: false } },
    ]));
    expect(inApp.checked).toBe(false);
  });

  it("rolls back a rejected change, shows an error, and clears it on the next change", async () => {
    let patchCalls = 0;
    server.use(
      http.patch("*/me/notification-preferences/:id", () => {
        patchCalls += 1;
        return patchCalls === 1
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json({});
      }),
    );
    await openNotifications();

    const failedSwitch = await screen.findByRole("switch", { name: "Roadmap updates - In-app" }) as HTMLInputElement;
    await userEvent.click(failedSwitch);

    expect((await screen.findByRole("alert")).textContent).toMatch(/rolled back/i);
    await waitFor(() => expect(failedSwitch.checked).toBe(true));

    await userEvent.click(screen.getByRole("switch", { name: "New openings - In-app" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("offers a retry when preferences fail to load", async () => {
    let calls = 0;
    server.use(
      http.get("*/me/notification-preferences", () => {
        calls += 1;
        return calls === 1
          ? new HttpResponse(null, { status: 404 })
          : HttpResponse.json({
              ROADMAP_UPDATES: { inAppEnabled: true, emailEnabled: false },
              NEW_OPENINGS: { inAppEnabled: false, emailEnabled: true },
              FEEDBACK_REPLIES: { inAppEnabled: true, emailEnabled: true },
              RESOURCE_LINK_PROBLEMS: { inAppEnabled: false, emailEnabled: false },
              LEARNING_REMINDERS: { inAppEnabled: true, emailEnabled: false },
              STREAK_NUDGES: { inAppEnabled: false, emailEnabled: true },
            });
      }),
    );
    await openNotifications();

    expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't fetch your notification preference/i);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("switch", { name: "Roadmap updates - In-app" })).toBeTruthy();
    expect(calls).toBe(2);
  });
});
