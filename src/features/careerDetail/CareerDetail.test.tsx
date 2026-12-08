import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiHandlers, renderAt, signOut } from "@/test/renderApp";
import { FRONTEND, pathways } from "@/test/fixtures/careersApi.fixture";

vi.setConfig({ testTimeout: 90_000 });

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
beforeEach(() => {
  const { pathway } = pathways[FRONTEND] as { pathway: { steps: object[] } };
  server.use(
    http.get("*/careers/:id/pathway", () =>
      HttpResponse.json({
        pathway: {
          ...pathway,
          steps: pathway.steps.map((step) => ({ ...step, skills: [{ id: "s1", name: "JavaScript" }] })),
        },
      }),
    ),
    ...apiHandlers(),
  );
  signOut();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const tabs = () => screen.findByRole("navigation", { name: "Career sections" });

describe("Career detail", () => {
  it("opens on the overview: the role, example work and skills, and no requirements", async () => {
    await renderAt(`/careers/${FRONTEND}`);

    expect(await screen.findByRole("heading", { name: "What the role involves" })).toBeTruthy();
    expect(screen.getByText("Turns designs into interfaces.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Example work activities" })).toBeTruthy();
    expect(screen.getByText("Build components")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Skills you’ll need" })).toBeTruthy();
    expect(screen.getByText("JavaScript")).toBeTruthy();
    expect(within(await tabs()).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Overview",
      "Career projection",
    ]);
    expect(screen.getByRole("link", { name: "Begin roadmap" }).getAttribute("href")).toBe(
      `/my-pathway/${FRONTEND}/overview`,
    );
  });

  it("says how people get into the career", async () => {
    await renderAt(`/careers/${FRONTEND}`);

    const entry = await screen.findByRole("region", { name: "How people get into it" });
    expect(within(entry).getByText("Key skills")).toBeTruthy();
  });

  it("keeps the skill gap check on the overview", async () => {
    await renderAt(`/careers/${FRONTEND}`);

    expect(await screen.findByRole("button", { name: "Check skill gap" })).toBeTruthy();
  });

  it("shows pay and growth on the career projection tab, saying where there is none", async () => {
    await renderAt(`/careers/${FRONTEND}`);

    await userEvent.click(within(await tabs()).getByRole("link", { name: "Career projection" }));

    const pay = await screen.findByRole("region", { name: "Pay & Job outlook" });
    expect(within(pay).getByText("$92,750")).toBeTruthy();
    expect(within(pay).getByText("Pay data for Nigeria is not available yet")).toBeTruthy();
    const growth = screen.getByRole("region", { name: "Career Growth" });
    expect(within(growth).getByText("High")).toBeTruthy();
    expect(within(growth).getByText("Growth outlook not available")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "What the role involves" })).toBeNull();
  });

  it("sends the old details link to the projection tab", async () => {
    const router = await renderAt(`/careers/${FRONTEND}/details`);

    expect(await screen.findByRole("region", { name: "Career Growth" })).toBeTruthy();
    expect(router.state.location.pathname).toBe(`/careers/${FRONTEND}`);
  });
});
