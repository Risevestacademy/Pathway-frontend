import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { apiHandlers, renderAt, signOut } from "@/test/renderApp";
import { stubDialog } from "@/test/renderWithRouter";
import { useAuthStore } from "@/lib/stores/authStore";
import { isAnalyticsOn, startAnalytics, stopAnalytics } from "../analyticsControl";

vi.mock("../analyticsControl", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../analyticsControl")>()),
  startAnalytics: vi.fn(() => Promise.resolve()),
  stopAnalytics: vi.fn(() => Promise.resolve()),
}));

const CONSENT_KEY = "pathway.analytics-consent.v1";
const server = setupServer();

beforeAll(() => {
  stubDialog();
  server.listen({ onUnhandledRequest: "bypass" });
});
beforeEach(() => {
  server.use(...apiHandlers());
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  signOut();
  localStorage.removeItem(CONSENT_KEY);
  vi.mocked(startAnalytics).mockClear();
  vi.mocked(stopAnalytics).mockClear();
});
afterAll(() => server.close());

/** Signed in, with this browser's analytics choice and the account's matching it. */
function signInWith(consent: "accepted" | "declined") {
  localStorage.setItem(CONSENT_KEY, consent);
  useAuthStore
    .getState()
    .setAuth(
      { id: "u1", email: "a@b.c", role: "USER", analyticsEnabled: consent === "accepted" },
      "token",
    );
  useAuthStore.getState().finishHydrating();
}

async function openPrivacy() {
  const user = userEvent.setup();
  const router = await renderAt("/settings");
  await user.click(screen.getByRole("tab", { name: "Privacy and data" }));
  return { user, router, panel: screen.getByRole("tabpanel", { name: "Privacy and data" }) };
}

function domainError(status: number, code: string) {
  return HttpResponse.json({ statusCode: status, message: code, error: "ERROR", code }, { status });
}

describe("isAnalyticsOn", () => {
  it("follows this browser's choice, else the account's setting", () => {
    expect(isAnalyticsOn("accepted", false)).toBe(true);
    expect(isAnalyticsOn("declined", true)).toBe(false);
    expect(isAnalyticsOn(null, false)).toBe(false);
    expect(isAnalyticsOn(null, true)).toBe(true);
    expect(isAnalyticsOn(null, undefined)).toBe(true);
  });
});

describe("Privacy tab", { timeout: 20_000 }, () => {
  it("links to the privacy policy", async () => {
    signInWith("declined");
    const { panel } = await openPrivacy();

    expect(within(panel).getByRole("link", { name: "Read the policy" }).getAttribute("href")).toBe(
      "/privacy",
    );
  });

  describe("Download my data", () => {
    it("requests an export and says a link is coming by email", async () => {
      let calls = 0;
      server.use(
        http.post("*/me/data-export", () => {
          calls += 1;
          return new HttpResponse(null, { status: 202 });
        }),
      );
      signInWith("declined");
      const { user, panel } = await openPrivacy();

      const button = within(panel).getByRole("button", { name: "Email me a copy" });
      await user.click(button);

      await waitFor(() =>
        expect(within(panel).getByRole("status").textContent).toMatch(
          /email a download link to a@b\.c.*works once and expires within 7 days/,
        ),
      );
      expect(calls).toBe(1);
      const requested = within(panel).getByRole("button", { name: "Requested" });
      expect(requested.getAttribute("aria-disabled")).toBe("true");
      await user.click(requested);
      expect(calls).toBe(1);
    });

    it("explains the daily limit", async () => {
      server.use(http.post("*/me/data-export", () => domainError(429, "EXPORT_LIMIT_REACHED")));
      signInWith("declined");
      const { user, panel } = await openPrivacy();

      await user.click(within(panel).getByRole("button", { name: "Email me a copy" }));

      expect((await within(panel).findByRole("alert")).textContent).toMatch(/last 24 hours/);
    });
  });

  describe("Usage analytics", () => {
    function recordPatches() {
      const patches: unknown[] = [];
      server.use(
        http.patch("*/users/me", async ({ request }) => {
          patches.push(await request.json());
          return HttpResponse.json({ id: "u1" });
        }),
      );
      return patches;
    }

    it("turns it on: saves to the account, records consent and starts analytics", async () => {
      const patches = recordPatches();
      signInWith("declined");
      const { user, panel } = await openPrivacy();

      const toggle = within(panel).getByRole<HTMLInputElement>("switch", { name: "Usage analytics" });
      expect(toggle.checked).toBe(false);
      await user.click(toggle);

      await waitFor(() => expect(startAnalytics).toHaveBeenCalledTimes(1));
      expect(patches).toEqual([{ analyticsEnabled: true }]);
      expect(localStorage.getItem(CONSENT_KEY)).toBe("accepted");
      expect(useAuthStore.getState().user?.analyticsEnabled).toBe(true);
      expect(toggle.checked).toBe(true);
    });

    it("turns it off: saves to the account, records the decline and stops analytics", async () => {
      const patches = recordPatches();
      signInWith("accepted");
      const { user, panel } = await openPrivacy();

      const toggle = within(panel).getByRole<HTMLInputElement>("switch", { name: "Usage analytics" });
      expect(toggle.checked).toBe(true);
      await user.click(toggle);

      await waitFor(() => expect(stopAnalytics).toHaveBeenCalledTimes(1));
      expect(patches).toEqual([{ analyticsEnabled: false }]);
      expect(localStorage.getItem(CONSENT_KEY)).toBe("declined");
      expect(useAuthStore.getState().user?.analyticsEnabled).toBe(false);
      expect(toggle.checked).toBe(false);
    });

    it("leaves everything as it was when the save fails", async () => {
      server.use(http.patch("*/users/me", () => new HttpResponse(null, { status: 500 })));
      signInWith("declined");
      const { user, panel } = await openPrivacy();

      const toggle = within(panel).getByRole<HTMLInputElement>("switch", { name: "Usage analytics" });
      await user.click(toggle);

      expect((await within(panel).findByRole("alert")).textContent).toMatch(/couldn’t save this setting/);
      expect(toggle.checked).toBe(false);
      expect(localStorage.getItem(CONSENT_KEY)).toBe("declined");
      expect(startAnalytics).not.toHaveBeenCalled();
    });
  });

  describe("Delete my account", () => {
    async function openDelete() {
      signInWith("declined");
      const opened = await openPrivacy();
      await opened.user.click(within(opened.panel).getByRole("button", { name: "Delete account" }));
      return { ...opened, dialog: screen.getByRole("dialog", { name: "Delete your account?" }) };
    }

    it("deletes with the password and DELETE, then signs out to the landing page", async () => {
      let body: unknown;
      server.use(
        http.delete("*/me/account", async ({ request }) => {
          body = await request.json();
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const { user, router, dialog } = await openDelete();

      await user.type(within(dialog).getByLabelText("Your password"), "my-password");
      await user.type(within(dialog).getByLabelText("Type DELETE to confirm"), "DELETE");
      await user.click(within(dialog).getByRole("button", { name: "Delete my account" }));

      expect((await within(dialog).findByRole("status")).textContent).toMatch(/signed you out/);
      expect(screen.getByRole("dialog", { name: "Your account is deleted" })).toBe(dialog);
      expect(body).toEqual({ currentPassword: "my-password", confirm: "DELETE" });

      await user.click(within(dialog).getByRole("button", { name: "Go to the home page" }));

      await waitFor(() => expect(router.state.location.pathname).toBe("/"));
      await waitFor(() => expect(useAuthStore.getState().user).toBeNull());
      expect(useAuthStore.getState().accessToken).toBeNull();
    });

    it("needs DELETE typed exactly before sending anything", async () => {
      let calls = 0;
      server.use(
        http.delete("*/me/account", () => {
          calls += 1;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const { user, dialog } = await openDelete();

      await user.type(within(dialog).getByLabelText("Your password"), "my-password");
      const confirm = within(dialog).getByLabelText("Type DELETE to confirm");
      await user.type(confirm, "delete");
      await user.click(within(dialog).getByRole("button", { name: "Delete my account" }));

      const alert = within(dialog).getByRole("alert");
      expect(alert.textContent).toMatch(/Type DELETE in capital letters/);
      expect(confirm.getAttribute("aria-invalid")).toBe("true");
      expect(confirm.getAttribute("aria-describedby")).toBe(alert.id);
      expect(calls).toBe(0);
    });

    it("keeps the account and the session after a wrong password", async () => {
      server.use(http.delete("*/me/account", () => domainError(401, "INVALID_CURRENT_PASSWORD")));
      const { user, dialog } = await openDelete();

      await user.type(within(dialog).getByLabelText("Your password"), "wrong");
      await user.type(within(dialog).getByLabelText("Type DELETE to confirm"), "DELETE");
      await user.click(within(dialog).getByRole("button", { name: "Delete my account" }));

      expect((await within(dialog).findByRole("alert")).textContent).toMatch(/password isn’t right/);
      expect(useAuthStore.getState().accessToken).toBe("token");
    });
  });
});
