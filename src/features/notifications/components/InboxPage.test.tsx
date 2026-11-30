import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiHandlers, renderAt, signIn, signOut } from "@/test/renderApp";

vi.setConfig({ testTimeout: 90_000 });

const server = setupServer();

const reply = {
  id: "0b7a6f3e-2c1d-4e5f-8a9b-1c2d3e4f5a6b",
  type: "FEEDBACK_REPLIED",
  category: "FEEDBACK_REPLIES",
  title: "We replied to your feedback",
  body: "Our team replied to feedback you sent.",
  isRead: false,
  readAt: null,
  targetType: "FEEDBACK",
  targetId: "5d2c8a41-7e3b-4f6a-9c0d-2b1e4f7a8c93",
  createdAt: new Date().toISOString(),
};
const resolved = {
  ...reply,
  id: "1c8b7a4f-3d2e-4f6a-9b0c-2d3e4f5a6b7c",
  type: "FEEDBACK_RESOLVED",
  title: "We fixed what you reported",
  isRead: true,
  readAt: new Date().toISOString(),
};

let readOne: string[];
let readAll: number;

beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
beforeEach(() => {
  readOne = [];
  readAll = 0;
  server.use(
    ...apiHandlers(),
    http.get("*/me/notifications/unread-count", () => HttpResponse.json({ count: 1 })),
    http.get("*/me/notifications", () => HttpResponse.json({ items: [reply, resolved], nextCursor: null })),
    http.patch("*/me/notifications/read-all", () => {
      readAll += 1;
      return HttpResponse.json({ unreadCount: 0 });
    }),
    http.patch("*/me/notifications/:id/read", ({ params }) => {
      readOne.push(params.id as string);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  signIn();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  signOut();
});
afterAll(() => server.close());

describe("Notifications page with the inbox", () => {
  it("shows the inbox from the API, with the server's unread count", async () => {
    await renderAt("/notifications");

    expect(await screen.findByText("We replied to your feedback")).toBeTruthy();
    expect(screen.getByText("We fixed what you reported")).toBeTruthy();
    expect(screen.getByRole("tab", { name: /Unread/ }).textContent).toContain("1");
  });

  it("marks one notification read", async () => {
    await renderAt("/notifications");
    const main = screen.getByRole("main");

    await userEvent.click(await within(main).findByRole("button", { name: /^Mark as read/ }));

    await vi.waitFor(() => expect(readOne).toEqual([reply.id]));
  });

  it("marks them all read", async () => {
    await renderAt("/notifications");
    const main = screen.getByRole("main");

    await userEvent.click(await within(main).findByRole("button", { name: "Mark all read" }));

    await vi.waitFor(() => expect(readAll).toBe(1));
  });

  it("offers a retry when the inbox can't load", async () => {
    server.use(http.get("*/me/notifications", () => new HttpResponse(null, { status: 500 })));
    await renderAt("/notifications");

    expect(await screen.findByText("We couldn’t load your notifications", undefined, { timeout: 60_000 })).toBeTruthy();
  });
});
