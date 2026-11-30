import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiHandlers, renderAt, signOut } from "@/test/renderApp";

vi.setConfig({ testTimeout: 90_000 });

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledRequest: "bypass" });
  // The landing layout checks reduced motion, and jsdom has no matchMedia.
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
beforeEach(() => {
  server.use(...apiHandlers());
  signOut();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const emptyCatalogue = () => server.use(http.get("*/careers", () => HttpResponse.json({ items: [] })));

describe("Explore page states", () => {
  it("says the catalogue is empty, not that nothing matched, when no filters are set", async () => {
    emptyCatalogue();
    await renderAt("/explore");

    expect(await screen.findByText("No careers available yet")).toBeTruthy();
    expect(screen.queryByText("No careers match")).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  it("loads the catalogue again from the empty state", async () => {
    let requests = 0;
    server.use(
      http.get("*/careers", () => {
        requests += 1;
        return HttpResponse.json({ items: [] });
      }),
    );
    await renderAt("/explore");
    await screen.findByText("No careers available yet");
    const before = requests;

    await userEvent.click(screen.getByRole("button", { name: "Check again" }));

    await vi.waitFor(() => expect(requests).toBeGreaterThan(before));
  });

  it("offers to clear filters when a search finds nothing", async () => {
    await renderAt("/explore?q=zzz");

    expect(await screen.findByText("No careers match")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(await screen.findByText("Frontend Developer")).toBeTruthy();
  });
});
