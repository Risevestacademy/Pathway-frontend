import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { ChangesRequestedNotice } from "./ChangesRequestedNotice";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

const mine = (status: string) => ({
  id: "ses-old",
  status,
  createdAt: "2026-12-01T10:00:00.000Z",
  submittedAt: "2026-12-02T10:00:00.000Z",
  publishedAt: null,
  revisionCount: 1,
  latestReview:
    status === "CHANGES_REQUESTED"
      ? {
          decision: "CHANGES_REQUESTED",
          note: "Please shorten the role summary.",
          reviewer: "Ada Reviewer",
          createdAt: "2026-12-03T10:00:00.000Z",
        }
      : null,
});

let opened: unknown;
let seeded: { changes: unknown[] } | null;
const onStarted = vi.fn();

function serve(sessions: unknown[]) {
  server.use(
    http.get("*/admin/sessions/mine", () => HttpResponse.json({ sessions })),
    http.get("*/admin/sessions/ses-old/reviews", () =>
      HttpResponse.json({
        sessionId: "ses-old",
        reviews: [
          {
            id: "r2",
            decision: "CHANGES_REQUESTED",
            note: "Please shorten the role summary.",
            reviewer: "Ada Reviewer",
            createdAt: "2026-12-03T10:00:00.000Z",
          },
          {
            id: "r1",
            decision: "CHANGES_REQUESTED",
            note: "The title is unclear.",
            reviewer: null,
            createdAt: "2026-12-02T12:00:00.000Z",
          },
        ],
      }),
    ),
    http.get("*/admin/sessions/ses-old/snapshots", () =>
      HttpResponse.json({
        snapshots: [
          {
            revisionId: "rev-1",
            updatedAt: "2026-12-01T10:00:00.000Z",
            contentType: "CAREER",
            contentId: "career-1",
            snapshot: { career: { title: "QA" } },
          },
        ],
      }),
    ),
    http.post("*/admin/sessions", async ({ request }) => {
      opened = await request.json();
      return HttpResponse.json({
        id: "ses-new",
        contextType: "CAREER",
        contextId: "career-1",
        status: "DRAFT",
        revisions: [],
      });
    }),
    http.post("*/admin/sessions/ses-new/draft", async ({ request }) => {
      seeded = (await request.json()) as typeof seeded;
      return HttpResponse.json({ id: "ses-new", status: "DRAFT", revisions: [], validation: [] });
    }),
  );
}

beforeEach(() => {
  opened = null;
  seeded = null;
  onStarted.mockReset();
});

function renderNotice() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ChangesRequestedNotice careerId="career-1" onStarted={onStarted} />
    </QueryClientProvider>,
  );
}

describe("ChangesRequestedNotice", () => {
  it("shows who asked for changes and what they said", async () => {
    serve([mine("CHANGES_REQUESTED")]);
    renderNotice();

    expect(await screen.findByText("Changes requested")).toBeTruthy();
    expect(screen.getByText(/Ada Reviewer/)).toBeTruthy();
    expect(screen.getByText(/Please shorten the role summary\./)).toBeTruthy();
  });

  it("shows nothing when the newest session isn't waiting on changes", async () => {
    serve([mine("DRAFT"), { ...mine("CHANGES_REQUESTED"), id: "older" }]);
    renderNotice();

    await waitFor(() => expect(screen.queryByText("Changes requested")).toBeNull());
    expect(screen.queryByRole("button", { name: "Start a new draft from these changes" })).toBeNull();
  });

  it("lists every review on request", async () => {
    serve([mine("CHANGES_REQUESTED")]);
    renderNotice();
    await userEvent.click(await screen.findByRole("button", { name: "See all reviews" }));

    expect(await screen.findByText("The title is unclear.")).toBeTruthy();
    expect(screen.getByText(/A reviewer ·/)).toBeTruthy();
  });

  it("starts a new draft holding the same changes", async () => {
    serve([mine("CHANGES_REQUESTED")]);
    renderNotice();
    await userEvent.click(
      await screen.findByRole("button", { name: "Start a new draft from these changes" }),
    );

    await waitFor(() => expect(onStarted).toHaveBeenCalled());
    expect(opened).toEqual({ contextType: "CAREER", contextId: "career-1" });
    expect(seeded?.changes).toEqual([
      { contentType: "CAREER", contentId: "career-1", snapshot: { career: { title: "QA" } } },
    ]);
  });

  it("says so when the new draft can't be started", async () => {
    serve([mine("CHANGES_REQUESTED")]);
    server.use(
      http.post("*/admin/sessions", () =>
        HttpResponse.json({ code: "SESSION_ALREADY_OPEN" }, { status: 409 }),
      ),
    );
    renderNotice();
    await userEvent.click(
      await screen.findByRole("button", { name: "Start a new draft from these changes" }),
    );

    expect((await screen.findByRole("alert")).textContent).toMatch(/already have an open draft/);
    expect(onStarted).not.toHaveBeenCalled();
  });
});
