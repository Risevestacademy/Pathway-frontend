import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { setupServer } from "msw/node";
import { apiHandlers, renderAt, signOut } from "@/test/renderApp";

const server = setupServer();

beforeAll(() => {
  // The landing nav reads the reduced-motion setting; jsdom has no matchMedia.
  window.matchMedia ??= (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
  server.listen({ onUnhandledRequest: "bypass" });
});
beforeEach(() => {
  server.use(...apiHandlers());
  signOut();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("/privacy", { timeout: 20_000 }, () => {
  it("opens without signing in, with the date it was last updated", async () => {
    const router = await renderAt("/privacy");

    expect(router.state.location.pathname).toBe("/privacy");
    expect(screen.getByRole("heading", { level: 1, name: "How Pathway uses your data" })).toBeTruthy();
    expect(screen.getByText("Last updated: 7 December 2026")).toBeTruthy();
    expect(document.title).toBe("Privacy policy · Pathway");
  });

  it("covers each topic under its own heading, with contents linking to them", async () => {
    await renderAt("/privacy");

    for (const name of [
      "What we keep and why",
      "Usage analytics, only if you agree",
      "Error reports",
      "Get a copy of your data",
      "Delete your account",
    ]) {
      const heading = screen.getByRole("heading", { level: 2, name });
      const link = screen.getByRole("link", { name });
      expect(link.getAttribute("href")).toBe(`#${heading.id}`);
    }
    const contact = screen.getByText(/Attention: Data Protection Officer/);
    expect(contact.tagName).toBe("ADDRESS");
    expect(contact.textContent).toContain("Talent Factory Africa (RC 8837461)");
    expect(contact.textContent).toContain("Yaba, Lagos, Nigeria");
  });
});
