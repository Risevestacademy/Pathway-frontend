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

async function renderNav(path = "/") {
  const router = createRouter({
    routeTree: createRootRoute({ component: LandingNav }),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("link", { name: "Pathway home" });
}

describe("LandingNav current section", () => {
  const exploreLinks = () => screen.getAllByRole("link", { name: "Explore" });

  it("leaves Explore grey on the home page, which isn't in any section", async () => {
    await renderNav("/");
    for (const link of exploreLinks()) {
      expect(link.getAttribute("aria-current")).toBeNull();
      expect(link.className).toContain("text-grey-500");
    }
  });

  it("marks Explore as the current page inside Explore", async () => {
    await renderNav("/explore");
    for (const link of exploreLinks()) {
      expect(link.getAttribute("aria-current")).toBe("page");
      expect(link.className).toContain("text-ink");
    }
  });

  it("leaves Explore grey on a page outside it, such as the privacy page", async () => {
    await renderNav("/privacy");
    for (const link of exploreLinks()) {
      expect(link.getAttribute("aria-current")).toBeNull();
      expect(link.className).toContain("text-grey-500");
      expect(link.className).not.toMatch(/(^|\s)text-ink(\s|$)/);
    }
  });
});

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

  it("gives Opportunities no pill yet", async () => {
    await renderNav();

    const opportunities = screen.getAllByTitle("Coming soon").filter((el) => el.textContent?.startsWith("Opportunities"));
    for (const item of opportunities) expect(item.querySelector("[aria-hidden]")).toBeNull();
  });
});
