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

describe("Careers page", () => {
  it("shows the top nav, the explore tabs and the compare button", async () => {
    await renderAt("/careers");

    expect(await screen.findByRole("navigation", { name: "Main" })).toBeTruthy();
    const tabs = screen.getByRole("navigation", { name: "Explore sections" });
    expect(tabs.querySelector('[aria-current="page"]')?.textContent).toBe("Careers");
    const compare = screen.getByRole("link", { name: "Compare careers" });
    expect(compare.getAttribute("href")).toBe("/careers/compare");
  });

  it("shows each career's one-line description", async () => {
    await renderAt("/careers");

    expect(await screen.findByText("Builds what people see.")).toBeTruthy();
  });

  it("shows each career's first skills and a link to open it", async () => {
    await renderAt("/careers");

    expect(await screen.findByText("JavaScript · Git · CSS")).toBeTruthy();
    const open = screen.getByRole("link", { name: "Open Pathway for Frontend Developer" });
    expect(open.getAttribute("href")).toBe("/careers/11111111-1111-4111-8111-111111111111");
  });

  it("finds a career by words in its description", async () => {
    await renderAt("/careers");
    await screen.findByText("Frontend Developer");

    await userEvent.type(screen.getByRole("searchbox"), "answers in data");

    await waitFor(() => expect(screen.queryByText("Frontend Developer")).toBeNull());
    expect(screen.getByText("Data Analyst")).toBeTruthy();
  });

  it("filters the list by what is typed in the search", async () => {
    await renderAt("/careers");
    await screen.findByText("Frontend Developer");

    await userEvent.type(screen.getByRole("searchbox"), "analyst");

    await waitFor(() => expect(screen.queryByText("Frontend Developer")).toBeNull());
    expect(screen.getByText("Data Analyst")).toBeTruthy();
  });

  it("says nothing matched and lets the search be cleared", async () => {
    await renderAt("/careers");
    await screen.findByText("Frontend Developer");

    await userEvent.type(screen.getByRole("searchbox"), "zzz");
    await userEvent.click(await screen.findByRole("button", { name: "Clear search" }));

    expect(await screen.findByText("Frontend Developer")).toBeTruthy();
  });

  it("restores the search from the link", async () => {
    await renderAt("/careers?q=designer");

    expect(await screen.findByText("Product Designer")).toBeTruthy();
    expect(screen.queryByText("Frontend Developer")).toBeNull();
  });
  it("says why careers are recommended: the level and interest they chose (PRD FR-11)", async () => {
    useSession.setState({ level: "recent-graduate", interest: "software" });
    await renderAt("/careers");

    const reason = await screen.findByText(/Recommended because they match your level/);
    expect(reason.textContent).toContain("Recent graduate");
    expect(reason.textContent).toContain("Software");
  });

  it("names only the interest when no level was chosen", async () => {
    useSession.setState({ interest: "software" });
    await renderAt("/careers");

    const reason = await screen.findByText(/Recommended because they match your interest/);
    expect(reason.textContent).toContain("Software");
    expect(reason.textContent).not.toContain("level");
  });

  it("lets them leave the recommendation for every career", async () => {
    useSession.setState({ level: "recent-graduate", interest: "software" });
    await renderAt("/careers");

    await userEvent.click(await screen.findByRole("button", { name: "see all careers" }));

    expect(screen.queryByText(/Recommended because/)).toBeNull();
  });
});
