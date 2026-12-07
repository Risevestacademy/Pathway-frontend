import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { AdminCareerRow } from "../admin.utils";
import { useAdminStore } from "../adminStore";
import { PublishCareerDialog } from "./CareerStatusDialogs";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
beforeEach(() => useAdminStore.getState().reset());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

const career = { id: "c1", title: "QA Engineer" } as AdminCareerRow;

const approved = (patch: Record<string, unknown> = {}) => ({
  id: "ses-1",
  contextType: "CAREER",
  contextId: "c1",
  contextTitle: "QA Engineer",
  submittedAt: "2026-12-01T09:00:00.000Z",
  approvedAt: "2026-12-02T09:00:00.000Z",
  submittedBy: "Ada",
  approvedBy: "Grace",
  revisionCount: 1,
  stale: false,
  ...patch,
});

const queue = (sessions: unknown[]) =>
  server.use(
    http.get("*/admin/sessions/approved", () =>
      HttpResponse.json({ sessions, nextCursor: null }),
    ),
  );

function open(onClose = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PublishCareerDialog career={career} onClose={onClose} />
    </QueryClientProvider>,
  );
  return onClose;
}

const button = () => screen.getByRole<HTMLButtonElement>("button", { name: "Publish career" });

describe("PublishCareerDialog", () => {
  it("publishes this career’s approved changes, found on a later page", async () => {
    let published = "";
    server.use(
      http.get("*/admin/sessions/approved", ({ request }) =>
        new URL(request.url).searchParams.get("cursor")
          ? HttpResponse.json({ sessions: [approved()], nextCursor: null })
          : HttpResponse.json({
              sessions: [approved({ id: "other", contextId: "c2" })],
              nextCursor: "next-1",
            }),
      ),
      http.post("*/admin/sessions/:id/publish", ({ params }) => {
        published = String(params.id);
        return HttpResponse.json({ sessionId: params.id, idMap: {} });
      }),
    );
    useAdminStore.getState().setStatus("c1", "draft");
    const onClose = open();

    expect(await screen.findByText(/Approved by Grace/)).toBeTruthy();
    await userEvent.click(button());

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(published).toBe("ses-1");
    expect(useAdminStore.getState().statusOverrides).toEqual({});
  });

  it("says when nothing is approved yet", async () => {
    queue([]);
    open();

    expect(await screen.findByText(/No approved changes to publish/)).toBeTruthy();
    expect(button().disabled).toBe(true);
  });

  it("won’t publish out-of-date changes", async () => {
    queue([approved({ stale: true })]);
    open();

    expect(await screen.findByText(/live content has changed/)).toBeTruthy();
    expect(button().disabled).toBe(true);
  });

  it("explains why the approved changes couldn’t be checked", async () => {
    server.use(
      http.get("*/admin/sessions/approved", () => HttpResponse.json({}, { status: 403 })),
    );
    open();

    expect(await screen.findByText("Only publishers and admins can publish.")).toBeTruthy();
    expect(button().disabled).toBe(true);
  });

  it("stays open and explains a failed publish", async () => {
    queue([approved()]);
    server.use(
      http.post("*/admin/sessions/ses-1/publish", () =>
        HttpResponse.json({ code: "PLAN_BLOCKED" }, { status: 400 }),
      ),
    );
    const onClose = open();

    await screen.findByText(/Approved by Grace/);
    await userEvent.click(button());

    expect(await screen.findByText(/Something is blocking these changes/)).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
