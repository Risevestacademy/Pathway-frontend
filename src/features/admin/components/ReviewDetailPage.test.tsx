import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { useAuthStore } from "../../../lib/stores/authStore";
import type { EditSession, EditSessionStatus, SessionDiff } from "../adminSessions.types";
import { ReviewDetailPage } from "./ReviewDetailPage";

const navigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
  useNavigate: () => navigate,
}));

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  navigate.mockClear();
  useAuthStore.getState().clearAuth();
});
afterAll(() => server.close());

const session = (over: Partial<EditSession> = {}): EditSession => ({
  id: "ses-1",
  contextType: "CAREER",
  contextId: "career-1",
  status: "IN_REVIEW",
  createdById: "author-1",
  createdCareer: false,
  createdAt: "2026-10-30T11:00:00.000Z",
  updatedAt: "2026-10-30T12:00:00.000Z",
  submittedAt: "2026-10-30T12:00:00.000Z",
  publishedAt: null,
  revisions: [],
  ...over,
});

const diff = (over: Partial<SessionDiff> = {}): SessionDiff => ({
  sessionId: "ses-1",
  contextType: "CAREER",
  contextId: "career-1",
  contextTitle: "Data Analyst",
  submittedBy: "Amaka Obi",
  submittedAt: "2026-10-30T12:00:00.000Z",
  baseVersion: 3,
  liveVersion: 3,
  stale: false,
  blockers: [],
  advisories: [],
  sections: [
    {
      section: "details",
      contentType: "CAREER",
      changed: [
        {
          entityId: "career-1",
          entityTitle: "Data Analyst",
          changes: [
            {
              field: "title",
              label: "Title",
              before: { value: "Analyst" },
              after: { value: "Data Analyst" },
            },
            { field: "tags", label: "Tags", before: null, after: { value: ["SQL", "Excel"] } },
            {
              field: "fieldId",
              label: "Field",
              before: { value: "f-1" },
              after: { value: "f-2" },
              beforeLabel: "Business",
              afterLabel: "Technology",
            },
          ],
        },
      ],
      added: [{ id: "new-1", title: "Added step" }],
      removed: [{ id: "s-2", title: "Removed step" }],
      moved: [{ id: "s-3", title: "Moved step", fromOrder: 1, toOrder: 2 }],
    },
  ],
  ...over,
});

const signInAs = (role: string, id = "reviewer-1") =>
  useAuthStore.getState().setAuth({ id, email: "someone@example.com", role }, "token");

/** Serves the session as it currently is, so an action can change it. */
function serve(initial = session(), changes = diff()) {
  const state = { session: initial, reviews: [] as unknown[], published: 0 };
  server.use(
    http.get("*/admin/sessions/ses-1", () => HttpResponse.json(state.session)),
    http.get("*/admin/sessions/ses-1/diff", () => HttpResponse.json(changes)),
    http.post("*/admin/sessions/ses-1/review", async ({ request }) => {
      const body = (await request.json()) as { decision: EditSessionStatus };
      state.reviews.push(body);
      state.session = { ...state.session, status: body.decision };
      return HttpResponse.json({ sessionStatus: body.decision });
    }),
    http.post("*/admin/sessions/ses-1/publish", () => {
      state.published += 1;
      state.session = { ...state.session, status: "PUBLISHED" };
      return HttpResponse.json({ idMap: {} });
    }),
  );
  return state;
}

const renderPage = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ReviewDetailPage reviewId="ses-1" />
    </QueryClientProvider>,
  );
};

const button = (name: string) => screen.queryByRole("button", { name }) as HTMLButtonElement | null;
const ready = () => screen.findByRole("heading", { name: "Data Analyst", level: 1 });

describe("ReviewDetailPage changes", () => {
  it("shows what was changed, added, removed and moved", async () => {
    signInAs("REVIEWER");
    serve();
    renderPage();
    await ready();

    expect(screen.getByText(/Submitted by Amaka Obi/)).toBeTruthy();
    expect(screen.getByText("Title after").nextElementSibling?.textContent).toBe("Data Analyst");
    expect(screen.getByText("SQL, Excel")).toBeTruthy();
    expect(screen.getByText("Business")).toBeTruthy();
    expect(screen.getByText("Technology")).toBeTruthy();
    expect(screen.queryByText("f-1")).toBeNull();
    expect(screen.getByText("Added step")).toBeTruthy();
    expect(screen.getByText("Removed step")).toBeTruthy();
    expect(screen.getByText(/Moved step/).textContent).toContain("from 1 to 2");
  });

  it("shows an error with a retry when the changes can't be loaded", async () => {
    signInAs("REVIEWER");
    server.use(
      http.get("*/admin/sessions/ses-1", () => HttpResponse.json(session())),
      http.get("*/admin/sessions/ses-1/diff", () => HttpResponse.json({}, { status: 404 })),
    );
    renderPage();

    expect((await screen.findByRole("alert")).textContent).toContain(
      "These changes no longer exist.",
    );
    expect(button("Try again")).toBeTruthy();
    expect(button("Approve")).toBeNull();
  });
});

describe("ReviewDetailPage deciding", () => {
  it("approves without publishing, then stays so it can be published", async () => {
    signInAs("ADMIN");
    const state = serve();
    renderPage();
    await ready();

    fireEvent.click(button("Approve")!);

    expect(await screen.findByText("Approved, not yet published")).toBeTruthy();
    expect(state.reviews).toEqual([{ decision: "APPROVED" }]);
    expect(state.published).toBe(0);
    expect(navigate).not.toHaveBeenCalled();

    fireEvent.click(button("Publish")!);

    expect(await screen.findByText("Published")).toBeTruthy();
    expect(state.published).toBe(1);
  });

  it("sends changes back with the note and returns to the inbox", async () => {
    signInAs("REVIEWER");
    const state = serve();
    renderPage();
    await ready();

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  Add a source  " } });
    fireEvent.click(button("Request changes")!);

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/admin/reviews" }));
    expect(state.reviews).toEqual([{ decision: "CHANGES_REQUESTED", note: "Add a source" }]);
  });

  it("refuses a note over the limit", async () => {
    signInAs("REVIEWER");
    serve();
    renderPage();
    await ready();

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "a".repeat(2001) } });

    expect(screen.getByText("Keep the note to 2,000 characters or fewer.")).toBeTruthy();
    expect(button("Approve")!.disabled).toBe(true);
    expect(button("Request changes")!.disabled).toBe(true);
  });

  it("says why a decision was refused", async () => {
    signInAs("REVIEWER");
    serve();
    server.use(
      http.post("*/admin/sessions/ses-1/review", () =>
        HttpResponse.json({ code: "SESSION_STALE" }, { status: 409 }),
      ),
    );
    renderPage();
    await ready();

    fireEvent.click(button("Approve")!);

    expect((await screen.findByRole("alert")).textContent).toContain("can’t be approved");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("only lets out-of-date changes be sent back", async () => {
    signInAs("REVIEWER");
    serve(session(), diff({ stale: true, liveVersion: 4 }));
    renderPage();
    await ready();

    expect(screen.getByText("Out of date")).toBeTruthy();
    expect(button("Approve")!.disabled).toBe(true);
    expect(button("Request changes")!.disabled).toBe(false);
  });

  it("lists blockers and stops approval, but not for advisories", async () => {
    signInAs("REVIEWER");
    serve(
      session(),
      diff({
        blockers: [{ code: "X", message: "A step has no tasks", section: "steps" }],
        advisories: [
          { code: "Y", message: "A step is removed", section: "steps", learnersAffected: 3 },
        ],
      }),
    );
    renderPage();
    await ready();

    expect(screen.getByText(/A step has no tasks/)).toBeTruthy();
    expect(screen.getByText(/A step is removed/).textContent).toContain("3 learners affected");
    expect(button("Approve")!.disabled).toBe(true);
  });

  it("stops reviewers deciding on their own changes", async () => {
    signInAs("REVIEWER", "author-1");
    serve();
    renderPage();
    await ready();

    expect(screen.getByText(/your own changes/)).toBeTruthy();
    expect(button("Approve")!.disabled).toBe(true);
    expect(button("Request changes")!.disabled).toBe(true);
  });

  it("lets admins decide on their own changes", async () => {
    signInAs("ADMIN", "author-1");
    serve();
    renderPage();
    await ready();

    expect(button("Approve")!.disabled).toBe(false);
  });

  it("gives editors no decision", async () => {
    signInAs("EDITOR");
    serve();
    renderPage();
    await ready();

    expect(screen.getByText(/Only reviewers, publishers and admins/)).toBeTruthy();
    expect(button("Approve")!.disabled).toBe(true);
  });
});

describe("ReviewDetailPage after a decision", () => {
  it("lets publishers publish approved changes", async () => {
    signInAs("PUBLISHER");
    serve(session({ status: "APPROVED" }));
    renderPage();
    await ready();

    expect(button("Publish")!.disabled).toBe(false);
    expect(button("Approve")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("does not offer publishing to reviewers", async () => {
    signInAs("REVIEWER");
    serve(session({ status: "APPROVED" }));
    renderPage();
    await ready();

    expect(button("Publish")).toBeNull();
    expect(screen.getByText(/A publisher or admin can publish/)).toBeTruthy();
  });

  it.each([
    ["PUBLISHED", "Published"],
    ["CHANGES_REQUESTED", "Changes requested"],
    ["REJECTED", "Rejected"],
    ["DRAFT", "Not submitted yet"],
  ] as const)("offers no action once %s", async (status, title) => {
    signInAs("ADMIN");
    serve(session({ status }));
    renderPage();
    await ready();

    expect(screen.getByText(title)).toBeTruthy();
    expect(button("Approve")).toBeNull();
    expect(button("Publish")).toBeNull();
  });
});
