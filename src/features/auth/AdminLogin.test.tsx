import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiHandlers, renderAt, signOut } from "@/test/renderApp";
import { useAuthStore } from "@/lib/stores/authStore";

vi.setConfig({ testTimeout: 90_000 });

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
beforeEach(() => {
  server.use(...apiHandlers());
  signOut();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

async function logIn() {
  await userEvent.type(await screen.findByLabelText("Work email"), "ada@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "Password123!");
  await userEvent.click(screen.getByRole("button", { name: "Log in" }));
}

describe("Staff log in", () => {
  it("signs staff in through the admin endpoint and opens the admin", async () => {
    server.use(
      http.post("*/auth/admin/login", () =>
        HttpResponse.json({
          accessToken: "token",
          user: { id: "u1", email: "ada@example.com", role: "EDITOR" },
        }),
      ),
    );
    const router = await renderAt("/admin-login");

    await logIn();

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/admin(\/|$)/));
    expect(useAuthStore.getState().user?.role).toBe("EDITOR");
  });

  it("turns away an account without staff access", async () => {
    server.use(http.post("*/auth/admin/login", () => new HttpResponse(null, { status: 403 })));
    await renderAt("/admin-login");

    await logIn();

    expect((await screen.findByRole("alert")).textContent).toContain(
      "This account does not have admin access",
    );
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("says when the email or password is wrong, on the password box", async () => {
    server.use(http.post("*/auth/admin/login", () => new HttpResponse(null, { status: 401 })));
    await renderAt("/admin-login");

    await logIn();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "That email or password is not right. Try again, or reset it.",
    );
    expect(screen.getByLabelText("Password").getAttribute("aria-invalid")).toBe("true");
  });

  it("is invite only", async () => {
    await renderAt("/admin-login");

    expect(
      await screen.findByRole("heading", { name: "Log in to content admin" }),
    ).toBeTruthy();
    expect(screen.getByText("Ask an admin for an invite.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Create one" })).toBeNull();
    expect(screen.queryByText("You were signed out")).toBeNull();
  });

  it("says why when they were signed out", async () => {
    await renderAt("/admin-login?reason=signed-out");

    expect(await screen.findByText("You were signed out")).toBeTruthy();
  });

  it("is where a signed-out visit to the admin goes", async () => {
    const router = await renderAt("/admin");

    expect(router.state.location.pathname).toBe("/admin-login");
  });
});
