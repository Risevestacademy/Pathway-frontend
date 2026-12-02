import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupServer } from "msw/node";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiHandlers, renderAt, signOut } from "@/test/renderApp";
import { useSession } from "@/lib/stores/session";

vi.setConfig({ testTimeout: 90_000 });

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
beforeEach(() => {
  server.use(...apiHandlers());
  signOut();
  useSession.getState().resetSession();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("moving between pages", () => {
  it("puts focus on the new page's heading and names the page in the browser tab", async () => {
    const router = await renderAt("/careers");
    await screen.findByRole("heading", { level: 1, name: "Discover Pathways" });

    await router.navigate({ to: "/careers/compare" });

    const heading = await screen.findByRole("heading", { level: 1, name: "Compare Careers" });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(document.title).toBe("Compare careers · Pathway");
  });

  it("leaves focus alone when only the search changes, e.g. a filter", async () => {
    const router = await renderAt("/careers");
    await screen.findByRole("heading", { level: 1, name: "Discover Pathways" });
    const search = screen.getByRole("searchbox");
    search.focus();

    await router.navigate({ to: "/careers", search: { q: "data" } });
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(document.activeElement).toBe(search);
  });
});

describe("skip link", () => {
  it("is the first Tab stop and jumps to the page content", async () => {
    await renderAt("/careers");

    await userEvent.tab();
    const skip = screen.getByRole("link", { name: "Skip to main content" });
    expect(document.activeElement).toBe(skip);

    await userEvent.click(skip);
    expect(document.activeElement).toBe(screen.getByRole("main"));
  });
});
