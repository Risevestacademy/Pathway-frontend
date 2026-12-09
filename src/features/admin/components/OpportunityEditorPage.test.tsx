import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { queryKeys } from "../../../lib/queryKeys";
import type {
  AdminOpportunity,
  AdminOpportunityListItem,
  OpportunityRecord,
} from "../adminOpportunities.types";
import { NewOpportunityPage, OpportunityEditorPage } from "./OpportunityEditorPage";

const navigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

const CAREER_ID = "11111111-1111-4111-8111-111111111111";

const listItem = (overrides: Partial<AdminOpportunityListItem> = {}): AdminOpportunityListItem => ({
  id: "opp-1",
  title: "Backend Intern",
  type: "INTERNSHIP",
  organisation: "Northwind",
  location: "Lagos",
  status: "ROLLING",
  deadline: null,
  deadlineUnknown: true,
  verification: "DRAFT",
  verifier: null,
  verifiedAt: null,
  lastCheckedAt: null,
  createdById: "someone",
  createdAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

const full = (overrides: Partial<AdminOpportunity> = {}): AdminOpportunity => ({
  ...listItem(),
  description: "Build APIs.",
  responsibilities: ["Write code"],
  audience: ["Final-year students"],
  pay: null,
  duration: null,
  startDate: null,
  applyUrl: "https://example.com/apply",
  isPrivateOrg: true,
  careers: [{ id: CAREER_ID, title: "Backend Developer" }],
  updatedAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

let items: AdminOpportunityListItem[];
let posted: unknown;
let patched: unknown;
let publicReads: number;
/** No delay between keystrokes, so long forms stay fast when the suite runs in parallel. */
let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  user = userEvent.setup({ delay: null });
  navigate.mockReset();
  items = [];
  posted = undefined;
  patched = undefined;
  publicReads = 0;
  server.use(
    http.get("*/admin/careers", () =>
      HttpResponse.json({
        items: [
          { id: CAREER_ID, slug: "be", title: "Backend Developer", status: "PUBLISHED", version: 1, updatedAt: "2026-01-01T00:00:00.000Z" },
          { id: "draft-career", slug: "d", title: "Draft Career", status: "DRAFT", version: 1, updatedAt: "2026-01-01T00:00:00.000Z" },
        ],
        total: 2,
        page: 1,
        limit: 100,
      }),
    ),
    http.get("*/admin/opportunities", () =>
      HttpResponse.json({ items, total: items.length, page: 1, limit: 100 }),
    ),
    http.post("*/admin/opportunities", async ({ request }) => {
      posted = await request.json();
      return HttpResponse.json(full({ id: "new-1" }), { status: 201 });
    }),
    http.patch("*/admin/opportunities/opp-1", async ({ request }) => {
      patched = await request.json();
      return HttpResponse.json(full({ title: "Saved title" }));
    }),
  );
});

function renderUi(ui: React.ReactNode, seed?: OpportunityRecord) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (seed) client.setQueryData(queryKeys.admin.opportunities.detail(seed.listing.id), seed);
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return client;
}

const field = (label: string | RegExp) => screen.getByLabelText(label) as HTMLInputElement;

describe("adding a listing", () => {
  it("posts the listing and opens it", { timeout: 15000 }, async () => {
    renderUi(<NewOpportunityPage />);
    expect(document.title).toBe("Add a listing · Pathway");

    await user.type(field("Title"), "Backend Intern");
    await user.selectOptions(field("Type"), "INTERNSHIP");
    await user.type(field("Organisation"), "Northwind");
    await user.type(field("Location"), "Lagos");
    await user.type(field("Apply link"), "https://example.com/apply");
    await user.type(field("Description"), "Build APIs.");
    await user.type(field(/^Who can apply/), "Final-year students{enter}Recent graduates");
    await user.click(field("No deadline (rolling)"));
    await user.click(await screen.findByLabelText("Backend Developer"));
    expect(screen.queryByLabelText("Draft Career")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Create draft" }));

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(posted).toEqual({
      title: "Backend Intern",
      type: "INTERNSHIP",
      organisation: "Northwind",
      isPrivateOrg: false,
      location: "Lagos",
      description: "Build APIs.",
      responsibilities: [],
      audience: ["Final-year students", "Recent graduates"],
      applyUrl: "https://example.com/apply",
      careerIds: [CAREER_ID],
      deadlineUnknown: true,
    });
    expect(navigate).toHaveBeenCalledWith({
      to: "/admin/opportunities/$opportunityId",
      params: { opportunityId: "new-1" },
      search: { created: true },
    });
  });

  it("points at what's missing instead of posting", async () => {
    renderUi(<NewOpportunityPage />);

    await user.click(screen.getByRole("button", { name: "Create draft" }));

    const title = field("Title");
    expect(title.getAttribute("aria-invalid")).toBe("true");
    const describedBy = title.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy.split(" ").at(-1)!)?.textContent).toBe("Add the title.");
    expect(document.activeElement).toBe(title);
    expect(screen.getByText("Add the apply link.")).toBeTruthy();
    expect(posted).toBeUndefined();
  });

  it("keeps a deadline and rolling apart", async () => {
    renderUi(<NewOpportunityPage />);

    await user.type(field("Deadline (optional)"), "2027-01-31");
    await user.click(field("No deadline (rolling)"));

    expect(field("Deadline (optional)").value).toBe("");
    expect(field("Deadline (optional)").disabled).toBe(true);
  });
});

describe("editing a listing", () => {
  it("loads a verified listing from its public page and sends only what changed", async () => {
    items = [listItem({ verification: "VERIFIED", status: "OPEN", deadline: "2027-01-31T22:59:59.000Z", deadlineUnknown: false })];
    server.use(
      http.get("*/opportunities/opp-1", () => {
        publicReads += 1;
        return HttpResponse.json({
          ...full(),
          status: "OPEN",
          skills: [],
          isSaved: false,
        });
      }),
    );
    renderUi(<OpportunityEditorPage opportunityId="opp-1" />);

    expect(await screen.findByDisplayValue("Build APIs.")).toBeTruthy();
    expect(publicReads).toBe(1);
    expect(screen.getByText("Loaded from the public listing")).toBeTruthy();
    expect(field(/^Who can apply/).value).toBe("Final-year students");
    expect((await screen.findByLabelText("Backend Developer") as HTMLInputElement).checked).toBe(true);
    await waitFor(() => expect(document.title).toBe("Edit Backend Intern · Pathway"));

    await user.clear(field("Title"));
    await user.type(field("Title"), "Senior Backend Intern");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Changes saved")).toBeTruthy();
    expect(patched).toEqual({ title: "Senior Backend Intern" });
  });

  it("says what can't be loaded for an uncached draft and sends only the fields changed", async () => {
    items = [listItem()];
    server.use(
      http.get("*/opportunities/opp-1", () => {
        publicReads += 1;
        return HttpResponse.json({}, { status: 404 });
      }),
    );
    renderUi(<OpportunityEditorPage opportunityId="opp-1" />);

    expect(await screen.findByText("Some details can’t be loaded yet")).toBeTruthy();
    expect(field("Title").value).toBe("Backend Intern");
    expect(field("Description").value).toBe("");
    expect(field("No deadline (rolling)").checked).toBe(true);
    expect(publicReads).toBe(0);

    await user.clear(field("Location"));
    await user.type(field("Location"), "Abuja");
    await user.type(field("Description"), "New description.");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(patched).toEqual({ location: "Abuja", description: "New description." }));
    // Once saved, the full listing came back, so the form now has everything.
    expect(await screen.findByText("Changes saved")).toBeTruthy();
    expect(screen.queryByText("Some details can’t be loaded yet")).toBeNull();
  });

  it("uses the full listing a save left in the cache", async () => {
    renderUi(<OpportunityEditorPage opportunityId="opp-1" created />, {
      source: "admin",
      listing: full(),
    });

    expect(await screen.findByText("Listing created as a draft")).toBeTruthy();
    expect(field("Description").value).toBe("Build APIs.");
    expect(field("Private organisation").checked).toBe(true);
    expect(screen.queryByText("Some details can’t be loaded yet")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Nothing to save")).toBeTruthy();
    expect(patched).toBeUndefined();
  });

  it("lists what a verified listing would be missing after an edit", async () => {
    server.use(
      http.patch("*/admin/opportunities/opp-1", () =>
        HttpResponse.json(
          {
            code: "OPPORTUNITY_INCOMPLETE",
            details: { problems: [{ code: "MISSING_AUDIENCE", field: "audience", message: "x" }] },
          },
          { status: 400 },
        ),
      ),
    );
    renderUi(<OpportunityEditorPage opportunityId="opp-1" />, {
      source: "admin",
      listing: full({ verification: "VERIFIED" }),
    });

    await user.clear(await screen.findByLabelText(/^Who can apply/));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    const alert = await screen.findByText("We couldn’t save your changes");
    const box = within(alert.closest("[role=alert]") as HTMLElement);
    expect(
      box.getByText("This listing is verified, so it has to stay complete. It would be missing:"),
    ).toBeTruthy();
    expect(box.getByText("At least one “Who can apply” line")).toBeTruthy();
  });

  it("says when the listing isn't there", async () => {
    items = [];
    renderUi(<OpportunityEditorPage opportunityId="opp-1" />);

    expect(await screen.findByText("Listing not found")).toBeTruthy();
  });
});
