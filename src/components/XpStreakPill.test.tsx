import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { cleanup, screen, within } from "@testing-library/react";
import { apiHandlers, renderAt, signIn, signOut } from "@/test/renderApp";

vi.setConfig({ testTimeout: 90_000 });

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
beforeEach(() => {
  server.use(
    http.get("*/me/dashboard", () =>
      HttpResponse.json({ totals: { xp: 1200 }, streak: { current: 3, longest: 9 } }),
    ),
    ...apiHandlers(),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("XP and streak in the top bar", () => {
  it("shows a signed-in learner's XP and streak", async () => {
    signIn();
    await renderAt("/careers");

    const header = screen.getByRole("banner");
    const pill = await within(header).findByRole("group", { name: "Your XP and streak" });
    expect(pill.textContent).toContain("1,200 XP");
    expect(pill.textContent).toContain("3-day streak");
  });

  it("shows nothing to a signed-out visitor", async () => {
    signOut();
    await renderAt("/careers");

    expect(screen.queryByRole("group", { name: "Your XP and streak" })).toBeNull();
  });
});
