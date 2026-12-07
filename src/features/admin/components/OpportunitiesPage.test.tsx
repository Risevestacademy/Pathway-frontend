import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { useAuthStore } from "../../../lib/stores/authStore";
import type { AdminOpportunityListItem } from "../adminOpportunities.types";
import { OpportunitiesPage } from "./OpportunitiesPage";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

const ME = "me-1";

const make = (
  id: string,
  overrides: Partial<AdminOpportunityListItem> = {},
): AdminOpportunityListItem => ({
  id,
  title: `Listing ${id}`,
  type: "INTERNSHIP",
  organisation: `Org ${id}`,
  location: "Lagos",
  status: "OPEN",
  deadline: "2027-01-31T22:59:59.000Z",
  deadlineUnknown: false,
  verification: "DRAFT",
  verifier: null,
  verifiedAt: null,
  lastCheckedAt: null,
  createdById: "someone-else",
  createdAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

let listings: AdminOpportunityListItem[];
let queries: URLSearchParams[];
let statusBodies: { id: string; body: unknown }[];

function serve() {
  server.use(
    http.get("*/admin/opportunities", ({ request }) => {
      queries.push(new URL(request.url).searchParams);
      return HttpResponse.json({ items: listings, total: listings.length, page: 1, limit: 20 });
    }),
    http.patch("*/admin/opportunities/:id/status", async ({ request, params }) => {
      const body = await request.json();
      statusBodies.push({ id: String(params.id), body });
      return HttpResponse.json({
        id: params.id,
        verification: "VERIFIED",
        verifiedById: ME,
        verifiedAt: "2026-12-07T10:00:00.000Z",
        lastCheckedAt: null,
      });
    }),
  );
}

function signIn(role: string) {
  useAuthStore.setState({ user: { id: ME, email: "me@example.com", role, fullName: "Me" }, accessToken: "t" });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <OpportunitiesPage />
    </QueryClientProvider>,
  );
}

const row = (title: string) => screen.getByRole("rowheader", { name: new RegExp(title) }).closest("tr")!;

beforeEach(() => {
  queries = [];
  statusBodies = [];
  listings = [
    make("draft"),
    make("live", {
      verification: "VERIFIED",
      verifier: { id: "r1", name: "Ada Reviewer" },
      verifiedAt: "2026-12-02T10:00:00.000Z",
      lastCheckedAt: "2026-12-03T10:00:00.000Z",
    }),
    make("gone", { verification: "WITHDRAWN", deadline: null, deadlineUnknown: true, status: "ROLLING" }),
  ];
  signIn("REVIEWER");
  serve();
});

describe("OpportunitiesPage list", () => {
  it("shows each listing with its state, deadline, last check and verifier", async () => {
    renderPage();

    expect(await screen.findByRole("rowheader", { name: /Listing draft/ })).toBeTruthy();
    expect(document.title).toBe("Opportunities · Pathway");

    const live = within(row("Listing live"));
    expect(live.getByText("Verified")).toBeTruthy();
    expect(live.getByText("Ada Reviewer")).toBeTruthy();
    expect(live.getByText("3 Dec 2026")).toBeTruthy();

    const gone = within(row("Listing gone"));
    expect(gone.getByText("No deadline")).toBeTruthy();
    expect(gone.getByText("Never")).toBeTruthy();
    expect(gone.getByText("Withdrawn")).toBeTruthy();
    expect(screen.getByText("Showing 3 of 3 listings")).toBeTruthy();
  });

  it("sends the filters as the list query", async () => {
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing draft/ });
    expect(Object.fromEntries(queries[0])).toEqual({ page: "1", limit: "20" });

    await userEvent.selectOptions(screen.getByLabelText("Verification"), "VERIFIED");
    await userEvent.selectOptions(screen.getByLabelText("Type"), "JOB");
    await userEvent.selectOptions(screen.getByLabelText("Deadline status"), "CLOSING_SOON");
    await userEvent.click(screen.getByLabelText("Not checked in 30+ days"));

    await waitFor(() =>
      expect(Object.fromEntries(queries.at(-1)!)).toEqual({
        verification: "VERIFIED",
        type: "JOB",
        status: "CLOSING_SOON",
        lastCheckedOlderThanDays: "30",
        page: "1",
        limit: "20",
      }),
    );
  });

  it("says when no listings match the filters", async () => {
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing draft/ });
    listings = [];

    await userEvent.selectOptions(screen.getByLabelText("Type"), "HACKATHON");

    expect(await screen.findByText("No listings match")).toBeTruthy();
  });

  it("explains a failed load and offers a retry", async () => {
    server.use(
      http.get("*/admin/opportunities", () => HttpResponse.json({}, { status: 403 })),
    );
    renderPage();

    expect(await screen.findByText("Couldn’t load listings")).toBeTruthy();
    expect(screen.getByText("Only editors and above can manage opportunities.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("OpportunitiesPage actions", () => {
  it("verifies a draft", async () => {
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing draft/ });

    await userEvent.click(screen.getByRole("button", { name: "Verify Listing draft" }));

    await waitFor(() =>
      expect(statusBodies).toEqual([{ id: "draft", body: { verification: "VERIFIED" } }]),
    );
    expect(await screen.findByText("Verified “Listing draft”.")).toBeTruthy();
  });

  it("withdraws a verified listing after confirming", async () => {
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing draft/ });

    await userEvent.click(screen.getByRole("button", { name: "Withdraw Listing live" }));
    const dialog = await screen.findByRole("dialog");
    expect(statusBodies).toEqual([]);
    await userEvent.click(within(dialog).getByRole("button", { name: "Withdraw listing" }));

    await waitFor(() =>
      expect(statusBodies).toEqual([{ id: "live", body: { verification: "WITHDRAWN" } }]),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("Withdrew “Listing live”.")).toBeTruthy();
  });

  it("reinstates a withdrawn listing", async () => {
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing draft/ });

    await userEvent.click(screen.getByRole("button", { name: "Reinstate Listing gone" }));

    await waitFor(() =>
      expect(statusBodies).toEqual([{ id: "gone", body: { verification: "VERIFIED" } }]),
    );
  });

  it("marks a listing as checked", async () => {
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing draft/ });

    await userEvent.click(screen.getByRole("button", { name: "Mark checked Listing live" }));

    await waitFor(() =>
      expect(statusBodies).toEqual([{ id: "live", body: { markChecked: true } }]),
    );
  });

  it("lists what an incomplete listing still needs", async () => {
    server.use(
      http.patch("*/admin/opportunities/draft/status", () =>
        HttpResponse.json(
          {
            code: "OPPORTUNITY_INCOMPLETE",
            details: {
              problems: [
                { code: "MISSING_AUDIENCE", field: "audience", message: "x" },
                { code: "MISSING_CAREER_LINK", field: "careers", message: "y" },
              ],
            },
          },
          { status: 400 },
        ),
      ),
    );
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing draft/ });

    await userEvent.click(screen.getByRole("button", { name: "Verify Listing draft" }));

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Couldn’t verify “Listing draft”")).toBeTruthy();
    expect(within(alert).getByText("This listing can’t be verified yet. It still needs:")).toBeTruthy();
    expect(within(alert).getByText("At least one “Who can apply” line")).toBeTruthy();
    expect(within(alert).getByText("At least one linked career")).toBeTruthy();
  });

  it("explains when the server says the creator can't verify", async () => {
    server.use(
      http.patch("*/admin/opportunities/draft/status", () =>
        HttpResponse.json({ code: "CREATOR_CANNOT_VERIFY" }, { status: 403 }),
      ),
    );
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing draft/ });

    await userEvent.click(screen.getByRole("button", { name: "Verify Listing draft" }));

    expect(
      await screen.findByText(
        "You added this listing, so another reviewer has to verify it. Only admins can verify their own listings.",
      ),
    ).toBeTruthy();
  });
});

describe("OpportunitiesPage roles", () => {
  it("doesn't let a reviewer verify a listing they added, and says why", async () => {
    listings = [make("mine", { createdById: ME })];
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing mine/ });

    const verify = screen.getByRole("button", { name: "Verify Listing mine" });
    expect(verify.getAttribute("aria-disabled")).toBe("true");
    expect(verify.getAttribute("aria-describedby")).toBeTruthy();
    expect(
      screen.getByText("You added this listing, so another reviewer has to verify it."),
    ).toBeTruthy();

    await userEvent.click(verify);
    expect(statusBodies).toEqual([]);
  });

  it("lets an admin verify a listing they added", async () => {
    signIn("ADMIN");
    listings = [make("mine", { createdById: ME })];
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing mine/ });

    await userEvent.click(screen.getByRole("button", { name: "Verify Listing mine" }));

    await waitFor(() => expect(statusBodies).toHaveLength(1));
  });

  it("shows an editor no review actions, but lets them add and edit", async () => {
    signIn("EDITOR");
    renderPage();
    await screen.findByRole("rowheader", { name: /Listing draft/ });

    expect(screen.queryByRole("button", { name: /^Verify/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Withdraw/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Reinstate/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Mark checked/ })).toBeNull();
    expect(screen.getByText("Add listing")).toBeTruthy();
    expect(screen.getAllByText("Edit")).toHaveLength(3);
  });
});
