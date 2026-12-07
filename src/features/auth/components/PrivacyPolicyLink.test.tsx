import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { setupServer } from "msw/node";
import { apiHandlers, renderAt, signOut } from "@/test/renderApp";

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

describe("the Privacy Policy link", { timeout: 20_000 }, () => {
  it.each(["/signup", "/login"])("on %s goes to /privacy", async (path) => {
    await renderAt(path);

    const link = await screen.findByRole("link", { name: "Privacy Policy" });
    expect(link.getAttribute("href")).toBe("/privacy");
  });
});
