import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { HistoryTab } from "./HistoryTab";

let canReview = true;
vi.mock("../hooks/useCurrentMember", () => ({
  useCurrentMember: () => ({ canReview }),
}));

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());

const version = (n: number, over: object = {}) => ({
  version: n,
  publishedAt: `2026-12-0${n}T08:00:00.000Z`,
  isLive: false,
  sessionId: `ses-${n}`,
  submittedBy: "Ada Lovelace",
  approvedBy: "Grace Hopper",
  revisionCount: 2,
  changeSummary: `Change number ${n}`,
  ...over,
});

let requests: (string | null)[];
beforeEach(() => {
  canReview = true;
  requests = [];
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

function serve(pages: Record<string, { versions: object[]; nextCursor: string | null }>) {
  server.use(
    http.get("*/admin/careers/career-1/history", ({ request }) => {
      const cursor = new URL(request.url).searchParams.get("cursor");
      requests.push(cursor);
      return HttpResponse.json(pages[cursor ?? ""]);
    }),
  );
}

function renderTab() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <HistoryTab careerId="career-1" />
    </QueryClientProvider>,
  );
}

describe("HistoryTab", () => {
  it("lists the career's real versions, marking the live one", async () => {
    serve({ "": { versions: [version(2, { isLive: true }), version(1)], nextCursor: null } });
    renderTab();

    expect(await screen.findByText("Change number 2")).toBeTruthy();
    expect(screen.getByText("Change number 1")).toBeTruthy();
    expect(screen.getByText("v2 · live")).toBeTruthy();
    expect(screen.getAllByText("Ada Lovelace")).toHaveLength(2);
    expect(screen.queryByText("Not connected yet")).toBeNull();
  });

  it("loads the next page when asked", async () => {
    serve({
      "": { versions: [version(2)], nextCursor: "c2" },
      c2: { versions: [version(1)], nextCursor: null },
    });
    renderTab();
    await screen.findByText("Change number 2");
    expect(screen.queryByText("Change number 1")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Change number 1")).toBeTruthy();
    expect(requests).toEqual([null, "c2"]);
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("says when nothing has been published", async () => {
    serve({ "": { versions: [], nextCursor: null } });
    renderTab();

    expect(await screen.findByText("Nothing published yet")).toBeTruthy();
  });

  it("shows a version's details", async () => {
    serve({ "": { versions: [version(2, { isLive: true })], nextCursor: null } });
    renderTab();
    await userEvent.click(await screen.findByRole("button", { name: "View" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Grace Hopper")).toBeTruthy();
    expect(within(dialog).getByText(/2 changes/)).toBeTruthy();
  });

  it("offers a retry when the history can't be loaded", async () => {
    server.use(
      http.get("*/admin/careers/career-1/history", () => new HttpResponse(null, { status: 500 })),
    );
    renderTab();

    expect(await screen.findByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("asks nothing of people who can't see history, and says why", () => {
    canReview = false;
    renderTab();

    expect(screen.getByText(/Only reviewers, publishers and admins/)).toBeTruthy();
    expect(requests).toEqual([]);
  });
});
