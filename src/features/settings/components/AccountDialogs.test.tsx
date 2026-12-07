import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { apiHandlers, renderAt, signIn, signOut } from "@/test/renderApp";
import { stubDialog } from "@/test/renderWithRouter";
import { useAuthStore } from "@/lib/stores/authStore";

const server = setupServer();

beforeAll(() => {
  stubDialog();
  server.listen({ onUnhandledRequest: "bypass" });
});
beforeEach(() => {
  server.use(...apiHandlers());
  signIn();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  signOut();
  sessionStorage.clear();
});
afterAll(() => server.close());

function domainError(status: number, code: string) {
  return HttpResponse.json({ statusCode: status, message: code, error: "ERROR", code }, { status });
}

/** POST /auth/login, recording what it was sent. */
function loginHandler(email: string, sent: unknown[]) {
  return http.post("*/auth/login", async ({ request }) => {
    sent.push(await request.json());
    return HttpResponse.json({
      accessToken: "new-token",
      user: { id: "u1", email, role: "USER" },
    });
  });
}

describe("Change password dialog", { timeout: 20_000 }, () => {
  async function fillAndSubmit(current: string, next: string, confirm = next) {
    const user = userEvent.setup();
    await renderAt("/settings");
    await user.click(screen.getByRole("button", { name: "change password" }));
    const dialog = screen.getByRole("dialog", { name: "Change your password" });
    await user.type(within(dialog).getByLabelText("Current password"), current);
    await user.type(within(dialog).getByLabelText("New password"), next);
    await user.type(within(dialog).getByLabelText("Confirm new password"), confirm);
    await user.click(within(dialog).getByRole("button", { name: "Update password" }));
    return dialog;
  }

  it("shows the 8-character rule up front", async () => {
    const user = userEvent.setup();
    await renderAt("/settings");
    await user.click(screen.getByRole("button", { name: "change password" }));

    const newPassword = screen.getByLabelText("New password");
    const hint = screen.getByText("At least 8 characters.");
    expect(newPassword.getAttribute("aria-describedby")).toContain(hint.id);
  });

  it("changes the password, signs in again with it and says so", async () => {
    let body: unknown;
    const logins: unknown[] = [];
    server.use(
      http.patch("*/me/password", async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
      loginHandler("a@b.c", logins),
    );

    const dialog = await fillAndSubmit("old-password", "new-password");

    expect(await within(dialog).findByRole("status")).toHaveProperty(
      "textContent",
      "Your new password is saved. We signed you out on your other devices.",
    );
    expect(dialog.getAttribute("aria-labelledby")).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Password changed" })).toBe(dialog);
    expect(body).toEqual({
      currentPassword: "old-password",
      newPassword: "new-password",
      confirmPassword: "new-password",
    });
    expect(logins).toEqual([{ email: "a@b.c", password: "new-password" }]);
    expect(useAuthStore.getState().accessToken).toBe("new-token");
  });

  it("shows a wrong current password on that field and keeps the session", async () => {
    server.use(http.patch("*/me/password", () => domainError(401, "INVALID_CURRENT_PASSWORD")));

    const dialog = await fillAndSubmit("wrong-password", "new-password");

    const alert = await within(dialog).findByRole("alert");
    expect(alert.textContent).toMatch(/password isn’t right/);
    const current = within(dialog).getByLabelText("Current password");
    expect(current.getAttribute("aria-invalid")).toBe("true");
    expect(current.getAttribute("aria-describedby")).toContain(alert.id);
    expect(useAuthStore.getState().accessToken).toBe("token");
  });

  it("checks the length and the match before sending anything", async () => {
    let calls = 0;
    server.use(
      http.patch("*/me/password", () => {
        calls += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const dialog = await fillAndSubmit("old-password", "short", "other");

    expect(within(dialog).getByText("Use at least 8 characters.")).toBeTruthy();
    expect(within(dialog).getByText("Must match new password.")).toBeTruthy();
    expect(calls).toBe(0);
  });
});

describe("Change email dialog", { timeout: 20_000 }, () => {
  async function requestCode() {
    const user = userEvent.setup();
    await renderAt("/settings");
    await user.click(screen.getByRole("button", { name: "change email" }));
    const dialog = screen.getByRole("dialog", { name: "Change your email" });
    await user.type(within(dialog).getByLabelText("New email"), "new@example.com");
    await user.type(within(dialog).getByLabelText("Your password"), "my-password");
    await user.click(within(dialog).getByRole("button", { name: "Send code" }));
    await screen.findByRole("dialog", { name: "Check your inbox" });
    await user.type(within(dialog).getByLabelText("Digit 1 of 6"), "123456");
    await user.click(within(dialog).getByRole("button", { name: "Confirm email" }));
    return { user, dialog };
  }

  it("sends a code, confirms it, and shows the new email in Settings", async () => {
    const requests: unknown[] = [];
    const logins: unknown[] = [];
    server.use(
      http.post("*/me/email/change", async ({ request }) => {
        requests.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
      http.post("*/me/email/change/verify", async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json({ id: "u1", email: "new@example.com", role: "USER", emailVerified: true });
      }),
      loginHandler("new@example.com", logins),
    );

    const { user, dialog } = await requestCode();

    expect((await within(dialog).findByRole("status")).textContent).toMatch(
      /Your account email is now new@example.com/,
    );
    expect(requests).toEqual([
      { newEmail: "new@example.com", currentPassword: "my-password" },
      { code: "123456" },
    ]);
    expect(logins).toEqual([{ email: "new@example.com", password: "my-password" }]);
    expect(useAuthStore.getState().user?.email).toBe("new@example.com");

    await user.click(within(dialog).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("tabpanel", { name: "Account" }).textContent).toContain("new@example.com");
    expect(sessionStorage.getItem("pending-email-change:u1")).toBeNull();
  });

  it("says when the code is wrong and stays on the code step", async () => {
    server.use(
      http.post("*/me/email/change", () => new HttpResponse(null, { status: 204 })),
      http.post("*/me/email/change/verify", () => domainError(400, "INVALID_OR_EXPIRED_CODE")),
    );

    const { dialog } = await requestCode();

    expect((await within(dialog).findByRole("alert")).textContent).toMatch(/wrong or has expired/);
    expect(screen.getByRole("dialog", { name: "Check your inbox" })).toBe(dialog);
    expect(useAuthStore.getState().user?.email).toBe("a@b.c");
  });

  it("shows a wrong password on the first step", async () => {
    server.use(http.post("*/me/email/change", () => domainError(401, "INVALID_CURRENT_PASSWORD")));
    const user = userEvent.setup();
    await renderAt("/settings");
    await user.click(screen.getByRole("button", { name: "change email" }));
    const dialog = screen.getByRole("dialog", { name: "Change your email" });
    await user.type(within(dialog).getByLabelText("New email"), "new@example.com");
    await user.type(within(dialog).getByLabelText("Your password"), "wrong");
    await user.click(within(dialog).getByRole("button", { name: "Send code" }));

    expect((await within(dialog).findByRole("alert")).textContent).toMatch(/password isn’t right/);
    expect(within(dialog).getByLabelText("Your password").getAttribute("aria-invalid")).toBe("true");
    await waitFor(() => expect(sessionStorage.getItem("pending-email-change:u1")).toBeNull());
  });
});
