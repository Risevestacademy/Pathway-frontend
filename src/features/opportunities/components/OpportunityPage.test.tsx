import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiHandlers, renderAt, signIn, signOut } from "@/test/renderApp";

vi.setConfig({ testTimeout: 90_000 });

const server = setupServer();

const ID = "0b7a6f3e-2c1d-4e5f-8a9b-1c2d3e4f5a6b";
const listing = {
  id: ID,
  title: "Payments Engineering Intern",
  type: "INTERNSHIP",
  organisation: "Acme Pay",
  location: "Lagos, Nigeria",
  description: "Build payment features.",
  status: "OPEN",
  responsibilities: ["Ship a feature"],
  audience: ["Final-year students", "Recent graduates"],
  pay: null,
  duration: "12 weeks",
  startDate: null,
  deadline: null,
  applyUrl: "https://acme.example/jobs/42",
  careers: [{ id: "11111111-1111-4111-8111-111111111111", title: "Backend Engineer" }],
  skills: [{ id: "s1", name: "Go" }],
  isSaved: false,
};

let feedback: unknown[];

beforeAll(() => {
  server.listen({ onUnhandledRequest: "bypass" });
  // jsdom has no <dialog> modal support; the report dialog needs it.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
beforeEach(() => {
  feedback = [];
  server.use(
    ...apiHandlers(),
    http.get(`*/opportunities/${ID}`, () => HttpResponse.json(listing)),
    http.post("*/feedback", async ({ request }) => {
      feedback.push(await request.json());
      return new HttpResponse(null, { status: 201 });
    }),
  );
  signIn();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  signOut();
});
afterAll(() => server.close());

describe("Opportunity listing (PRD FR-12)", () => {
  it("shows who it is for and the related careers", async () => {
    await renderAt(`/opportunities/${ID}`);

    expect(await screen.findByRole("heading", { name: "Who it is for" })).toBeTruthy();
    expect(screen.getByText("Final-year students")).toBeTruthy();
    const careers = screen.getByRole("list", { name: "Related careers" });
    expect(within(careers).getByRole("link", { name: "Backend Engineer" }).getAttribute("href")).toBe(
      "/careers/11111111-1111-4111-8111-111111111111",
    );
  });

  it("says the deadline isn't announced, and never shows a blank pay or a 1970 start", async () => {
    await renderAt(`/opportunities/${ID}`);

    expect((await screen.findAllByText(/Deadline not announced/)).length).toBeGreaterThan(0);
    expect(screen.getByText("Pay not given")).toBeTruthy();
    expect(screen.getByText("Start: not given")).toBeTruthy();
    expect(screen.queryByText(/1970/)).toBeNull();
  });

  it("names the deadline when there is one", async () => {
    server.use(
      http.get(`*/opportunities/${ID}`, () => HttpResponse.json({ ...listing, deadline: "2026-12-15T12:00:00.000Z" })),
    );
    await renderAt(`/opportunities/${ID}`);

    expect((await screen.findAllByText(/Applications close Dec 15, 2026/)).length).toBeGreaterThan(0);
  });

  it("links a closed listing to the original, with its closing date", async () => {
    server.use(
      http.get(`*/opportunities/${ID}`, () =>
        HttpResponse.json({ ...listing, status: "CLOSED", deadline: "2026-10-15T12:00:00.000Z" }),
      ),
    );
    await renderAt(`/opportunities/${ID}`);

    expect(await screen.findByText("Application closed on Oct 15, 2026.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /View the original listing/ }).getAttribute("href")).toBe(
      "https://acme.example/jobs/42",
    );
  });

  it("lets a listing be reported, filed against the listing", async () => {
    await renderAt(`/opportunities/${ID}`);

    await userEvent.click(await screen.findByRole("button", { name: /^Report a problem/ }));
    // A general report opens "Send feedback"; other dialogs (e.g. the analytics notice) may be on the page.
    const dialog = within(await screen.findByRole("dialog", { name: "Send feedback" }));
    await userEvent.type(dialog.getByLabelText("Your feedback"), "The link is dead");
    await userEvent.click(dialog.getByRole("button", { name: "Send feedback" }));

    await screen.findByRole("dialog", { name: "Thanks, we got your feedback" });
    expect(feedback[0]).toMatchObject({ section: "GENERAL", targetType: "OPPORTUNITY", targetId: ID });
    expect((feedback[0] as { description: string }).description).toContain(
      "Opportunity: Payments Engineering Intern, Acme Pay (https://acme.example/jobs/42)",
    );
  });
});
