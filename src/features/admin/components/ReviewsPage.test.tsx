import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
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
