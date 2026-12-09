import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiHandlers, renderAt, signIn, signOut } from "@/test/renderApp";
import { afterSignUpPath } from "@/features/auth/afterSignUp";
import { setPendingVerificationEmail } from "@/features/auth/pendingVerification";
import { useSession } from "@/lib/stores/session";

vi.setConfig({ testTimeout: 90_000 });

const patches: unknown[] = [];
const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
beforeEach(() => {
  patches.length = 0;
  server.use(
    ...apiHandlers(),
    http.patch("*/users/me", async ({ request }) => {
      const body = await request.json();
      patches.push(body);
      return HttpResponse.json({ id: "u1", email: "a@b.c", role: "USER", careerStage: "RECENT_GRAD" });
    }),
  );
  signOut();
  useSession.getState().resetSession();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  sessionStorage.clear();
});
afterAll(() => server.close());

describe("afterSignUpPath", () => {
  it("starts a new account on onboarding, and an account with a level on the catalogue", () => {
    expect(afterSignUpPath({ careerStage: null })).toBe("/careers/onboarding");
    expect(afterSignUpPath({})).toBe("/careers/onboarding");
    expect(afterSignUpPath({ careerStage: "STUDENT" })).toBe("/careers");
  });
});

describe("onboarding after sign-up", () => {
  it("opens onboarding once the email is verified", async () => {
    server.use(
      http.post("*/auth/verify-email", () =>
        HttpResponse.json({
          user: { id: "u9", email: "new@b.c", role: "USER", careerStage: null },
          accessToken: "token",
        }),
      ),
    );
    setPendingVerificationEmail("new@b.c");
    const router = await renderAt("/verify-email");
    const user = userEvent.setup();

    await user.click(screen.getByRole("textbox", { name: "Digit 1 of 6" }));
    await user.keyboard("123456");
    await user.click(screen.getByRole("button", { name: "Verify and create account" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/careers/onboarding"));
  });

  it("saves a signed-in learner's level to their profile", async () => {
    signIn();
    const router = await renderAt("/careers/onboarding");
    const user = userEvent.setup();

    expect(screen.getByText(/save your answers to your profile/i)).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: /Recent graduate/ }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/careers/onboarding/about"));
    expect(patches).toEqual([{ careerStage: "RECENT_GRAD" }]);
  });

  it("keeps a signed-out visitor's level to this session", async () => {
    const router = await renderAt("/careers/onboarding");
    const user = userEvent.setup();

    await user.click(screen.getByRole("radio", { name: /Recent graduate/ }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/careers/onboarding/about"));
    expect(patches).toEqual([]);
  });
});
