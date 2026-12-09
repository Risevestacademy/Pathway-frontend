import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { ReviewQueueItem } from "../adminSessions.types";
import { ReviewsPage } from "./ReviewsPage";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));

vi.mock("./AdminLayout", () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

let canPublish = false;
vi.mock("../hooks/useCurrentMember", () => ({
  useCurrentMember: () => ({ canPublish }),
}));

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  canPublish = false;
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const row = (id: string, over: Partial<ReviewQueueItem> = {}): ReviewQueueItem => ({
  id,
  contextType: "CAREER",
  contextId: `career-${id}`,
  contextTitle: `Career ${id}`,
  submittedAt: "2026-10-28T10:00:00.000Z",
  submittedBy: "Amaka Obi",
  revisionCount: 2,
  stale: false,
  ...over,
});

const queue = (sessions: ReviewQueueItem[], nextCursor: string | null = null) =>
  server.use(
    http.get("*/admin/sessions/in-review", () => HttpResponse.json({ sessions, nextCursor })),
  );

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ReviewsPage />
    </QueryClientProvider>,
  );
};

describe("ReviewsPage", () => {
  it("lists what is waiting for review", async () => {
    queue([row("a")]);
    renderPage();

    expect(await screen.findByText("Career a")).toBeTruthy();
    expect(screen.getByText("2 changes")).toBeTruthy();
    expect(screen.getByText("Career")).toBeTruthy();
    expect(screen.getByText("Amaka Obi")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Review" })).toBeTruthy();
    expect(screen.getByText(/1 submission waiting/)).toBeTruthy();
    expect(screen.queryByText("Out of date")).toBeNull();
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("says when the submitter has no name", async () => {
    queue([row("a", { submittedBy: null })]);
    renderPage();

    expect(await screen.findByText("Name not set")).toBeTruthy();
  });

  it("marks a submission that is behind the live content, which can still be opened", async () => {
    queue([row("a", { stale: true })]);
    renderPage();

    expect(await screen.findByText("Out of date")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Review" })).toBeTruthy();
  });

  it("says when nothing is waiting", async () => {
    queue([]);
    renderPage();

    expect(await screen.findByText("You’re all caught up")).toBeTruthy();
  });

  it("loads more, and doesn't present a partial count as the total", async () => {
    server.use(
      http.get("*/admin/sessions/in-review", ({ request }) =>
        new URL(request.url).searchParams.has("cursor")
          ? HttpResponse.json({ sessions: [row("b")], nextCursor: null })
          : HttpResponse.json({ sessions: [row("a")], nextCursor: "next-1" }),
      ),
    );
    renderPage();

    expect(await screen.findByText(/1\+ submissions waiting/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Career b")).toBeTruthy();
    expect(screen.getByText("Career a")).toBeTruthy();
    expect(screen.getByText(/2 submissions waiting/)).toBeTruthy();
  });

  it("keeps what is loaded when the next page fails", async () => {
    server.use(
      http.get("*/admin/sessions/in-review", ({ request }) =>
        new URL(request.url).searchParams.has("cursor")
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json({ sessions: [row("a")], nextCursor: "next-1" }),
      ),
    );
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Load more" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "We couldn’t load the review queue.",
    );
    expect(screen.getByText("Career a")).toBeTruthy();
  });

  it("shows an error with a way to retry, not an empty inbox", async () => {
    let calls = 0;
    server.use(
      http.get("*/admin/sessions/in-review", () =>
        ++calls === 1
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json({ sessions: [row("a")], nextCursor: null }),
      ),
    );
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Career a")).toBeTruthy();
  });
});

describe("ReviewsPage ready to publish", () => {
  const approved = (id: string, over = {}) => ({
    ...row(id),
    approvedAt: "2026-10-29T10:00:00.000Z",
    approvedBy: "Tolu Ade",
    ...over,
  });
  const serveApproved = (sessions: unknown[], nextCursor: string | null = null) =>
    server.use(
      http.get("*/admin/sessions/approved", () => HttpResponse.json({ sessions, nextCursor })),
    );
  const section = () => screen.findByRole("region", { name: "Ready to publish" });

  beforeEach(() => {
    canPublish = true;
    queue([]);
  });

  it("lists approved changes, each with a way to open it", async () => {
    serveApproved([approved("a")]);
    renderPage();

    const list = within(await section());
    expect(await list.findByText("Career a")).toBeTruthy();
    expect(list.getByText("Tolu Ade")).toBeTruthy();
    expect(list.getByRole("link", { name: "Open" })).toBeTruthy();
  });

  it("marks approved changes that are now out of date", async () => {
    serveApproved([approved("a", { stale: true })]);
    renderPage();

    expect(await within(await section()).findByText("Out of date")).toBeTruthy();
  });

  it("says when nothing is waiting to be published", async () => {
    serveApproved([]);
    renderPage();

    expect(await within(await section()).findByText("Nothing to publish")).toBeTruthy();
  });

  it("loads more", async () => {
    server.use(
      http.get("*/admin/sessions/approved", ({ request }) =>
        new URL(request.url).searchParams.has("cursor")
          ? HttpResponse.json({ sessions: [approved("b")], nextCursor: null })
          : HttpResponse.json({ sessions: [approved("a")], nextCursor: "next-1" }),
      ),
    );
    renderPage();

    fireEvent.click(await within(await section()).findByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Career b")).toBeTruthy();
    expect(screen.getByText("Career a")).toBeTruthy();
  });

  it("shows an error with a way to retry", async () => {
    server.use(
      http.get("*/admin/sessions/approved", () => HttpResponse.json({}, { status: 500 })),
    );
    renderPage();

    const list = within(await section());
    expect(await list.findByRole("button", { name: "Try again" })).toBeTruthy();
    expect(list.queryByText("Nothing to publish")).toBeNull();
  });

  it("is left out for people who can’t publish", async () => {
    canPublish = false;
    renderPage();

    expect(await screen.findByText("You’re all caught up")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Ready to publish" })).toBeNull();
  });
});
