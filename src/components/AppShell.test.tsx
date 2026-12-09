import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupServer } from "msw/node";
import { cleanup, screen, within } from "@testing-library/react";
import { apiHandlers, renderAt, signOut } from "@/test/renderApp";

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

/** Only the wide sidebar, for the sign-in and onboarding forms, carries the copyright line. */
const sidebar = () => within(screen.getByRole("complementary"));

describe("App sidebar", () => {
  it.each(["/careers", "/careers/compare"])(
    "is the slim rail on %s",
    async (path) => {
      await renderAt(path);

      expect(sidebar().getByRole("link", { name: "Pathway home" })).toBeTruthy();
      expect(sidebar().queryByText(/©/)).toBeNull();
    },
  );

  it.each([
    "/login",
    "/signup",
    "/reset-password",
    "/careers/onboarding",
    "/careers/onboarding/about",
    "/careers/onboarding/goals",
  ])("stays wide on %s", async (path) => {
    await renderAt(path);

    expect(sidebar().getByText(/©/)).toBeTruthy();
  });
});
