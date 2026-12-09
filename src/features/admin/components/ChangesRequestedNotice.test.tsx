import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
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
let mineReads: number;
let seeded: { changes: unknown[] } | null;
const onStarted = vi.fn();

function serve(sessions: unknown[]) {
  server.use(
    http.get("*/admin/sessions/mine", () => {
      mineReads += 1;
      return HttpResponse.json({ sessions });
    }),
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
  mineReads = 0;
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

/** Waits for the sessions list to arrive and be drawn, so "nothing shown" means something. */
async function listLoaded() {
  await waitFor(() => expect(mineReads).toBeGreaterThan(0));
  await act(async () => {});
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
    await listLoaded();

    expect(screen.queryByText("Changes requested")).toBeNull();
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

  it("goes by creation time, not by the order the server lists them in", async () => {
    serve([
      { ...mine("CHANGES_REQUESTED"), id: "old", createdAt: "2026-11-01T10:00:00.000Z" },
      { ...mine("DRAFT"), id: "new", createdAt: "2026-12-05T10:00:00.000Z" },
    ]);
    renderNotice();
    await listLoaded();

    expect(screen.queryByText("Changes requested")).toBeNull();
  });

  it("tells assistive tech whether the reviews are showing", async () => {
    serve([mine("CHANGES_REQUESTED")]);
    renderNotice();
    const toggle = await screen.findByRole("button", { name: "See all reviews" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    await userEvent.click(toggle);

    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("opens no new draft when the saved changes can't be read", async () => {
    serve([mine("CHANGES_REQUESTED")]);
    server.use(
      http.get("*/admin/sessions/ses-old/snapshots", () => new HttpResponse(null, { status: 500 })),
    );
    renderNotice();
    await userEvent.click(
      await screen.findByRole("button", { name: "Start a new draft from these changes" }),
    );

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(opened).toBeNull();
    expect(onStarted).not.toHaveBeenCalled();
  });

  it("discards the empty draft when copying fails, so trying again works", async () => {
    serve([mine("CHANGES_REQUESTED")]);
    let discarded = 0;
    let opens = 0;
    let failSave = true;
    server.use(
      http.post("*/admin/sessions", () => {
        opens += 1;
        return HttpResponse.json({
          id: "ses-new",
          contextType: "CAREER",
          contextId: "career-1",
          status: "DRAFT",
          revisions: [],
        });
      }),
      http.post("*/admin/sessions/ses-new/draft", () =>
        failSave
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json({ id: "ses-new", status: "DRAFT", revisions: [], validation: [] }),
      ),
      http.delete("*/admin/sessions/ses-new", () => {
        discarded += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderNotice();
    const start = async () =>
      userEvent.click(
        await screen.findByRole("button", { name: "Start a new draft from these changes" }),
      );

    await start();
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(discarded).toBe(1);
    expect(onStarted).not.toHaveBeenCalled();

    failSave = false;
    await start();

    await waitFor(() => expect(onStarted).toHaveBeenCalled());
    expect(opens).toBe(2);
  });
});
