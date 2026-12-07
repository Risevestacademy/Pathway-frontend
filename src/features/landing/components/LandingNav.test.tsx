import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { useAuthStore } from "@/lib/stores/authStore";
import LandingNav from "./LandingNav";

// The hash links check reduced motion, and jsdom has no matchMedia.
beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ user: null, accessToken: null, isHydrating: true });
});

async function renderNav() {
  const router = createRouter({
    routeTree: createRootRoute({ component: LandingNav }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("link", { name: "Pathway home" });
}

describe("LandingNav account link", () => {
  it("shows neither Log in nor Open app while the session is being restored", async () => {
    await renderNav();

    expect(screen.getAllByRole("status", { name: /checking your sign-in/i }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: "Log in" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Open app" })).toBeNull();
  });

  it("goes straight to Open app when the restore finds a session", async () => {
    await renderNav();

    act(() => {
      useAuthStore.getState().setAuth({ id: "u1", email: "a@b.c", role: "USER" }, "token");
      useAuthStore.getState().finishHydrating();
    });

    expect(screen.getAllByRole("link", { name: "Open app" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: "Log in" })).toBeNull();
  });

  it("shows Log in once the restore finds no session", async () => {
    await renderNav();

    act(() => useAuthStore.getState().finishHydrating());

    expect(screen.getAllByRole("link", { name: "Log in" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("status", { name: /checking your sign-in/i })).toBeNull();
  });
});

describe("LandingNav coming-soon links", () => {
  it("tags Mentors as coming soon, visibly and for screen readers, and leaves it unlinked", async () => {
    await renderNav();

    expect(screen.queryByRole("link", { name: /mentors/i })).toBeNull();
    // Desktop nav and the (hidden) phone menu both render it.
    const mentors = screen.getAllByTitle("Coming soon").filter((el) => el.textContent?.startsWith("Mentors"));
    expect(mentors.length).toBe(2);
    for (const item of mentors) {
      expect(item.getAttribute("aria-disabled")).toBe("true");
      expect(item.textContent).toBe("Mentors (coming soon)Coming soon");
      // The pill is visual only; the sr-only text carries it for screen readers.
      expect(item.querySelector("[aria-hidden]")?.textContent).toBe("Coming soon");
    }
  });

  it("links Opportunities to the public listings, with no pill", async () => {
    await renderNav();

    // Desktop nav and the (hidden) phone menu.
    const links = screen.getAllByRole("link", { name: "Opportunities", hidden: true });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link.getAttribute("href")).toBe("/openings");
  });
});
