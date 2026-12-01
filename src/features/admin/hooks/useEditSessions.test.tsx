import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { queryKeys } from "../../../lib/queryKeys";
import type { EditSession, EditSessionStatus } from "../adminSessions.types";
import { useEditSession, useOpenDraftSession, useStartEditSession } from "./useEditSessions";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const session = (status: EditSessionStatus = "DRAFT"): EditSession => ({
  id: "ses-1",
  contextType: "CAREER",
  contextId: "career-1",
  status,
  createdById: "user-1",
  createdAt: "2026-10-30T11:00:00.000Z",
  updatedAt: "2026-10-30T12:00:00.000Z",
  submittedAt: null,
  publishedAt: null,
  revisions: [],
});

const input = { contextType: "CAREER", contextId: "career-1" } as const;
const draftKey = queryKeys.admin.sessions.openDraft("CAREER", "career-1");
const detailKey = queryKeys.admin.sessions.detail("ses-1");

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

const alreadyOpen = () =>
  http.post("*/admin/sessions", () =>
    HttpResponse.json(
      { code: "SESSION_ALREADY_OPEN", details: { sessionId: "ses-1" } },
      { status: 409 },
    ),
  );

describe("useOpenDraftSession", () => {
  it("loads the open draft for a career", async () => {
    server.use(http.get("*/admin/sessions", () => HttpResponse.json(session())));

    const { result } = renderHook(() => useOpenDraftSession("CAREER", "career-1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(session());
  });

  it("waits for a context id before asking", () => {
    // No handler is registered, so any request would fail the test.
    const { result } = renderHook(() => useOpenDraftSession("CAREER", undefined), { wrapper });

    expect(result.current.fetchStatus).toBe("idle");
  });
});

describe("useEditSession", () => {
  it("loads one session", async () => {
    server.use(http.get("*/admin/sessions/ses-1", () => HttpResponse.json(session())));

    const { result } = renderHook(() => useEditSession("ses-1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(session());
  });

  it("waits for a session id before asking", () => {
    const { result } = renderHook(() => useEditSession(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe("idle");
  });
});

describe("useStartEditSession", () => {
  it("opens a session and remembers it as the open draft", async () => {
    server.use(http.post("*/admin/sessions", () => HttpResponse.json(session())));
    const { result } = renderHook(() => useStartEditSession(), { wrapper });

    act(() => result.current.mutate(input));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(session());
    expect(queryClient.getQueryData(draftKey)).toEqual(session());
    expect(queryClient.getQueryData(detailKey)).toEqual(session());
  });

  it("resumes the session that is already open", async () => {
    server.use(
      alreadyOpen(),
      http.get("*/admin/sessions/ses-1", () => HttpResponse.json(session())),
    );
    const { result } = renderHook(() => useStartEditSession(), { wrapper });

    act(() => result.current.mutate(input));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(session());
    expect(queryClient.getQueryData(draftKey)).toEqual(session());
  });

  it("does not treat a resumed session that left draft as the open draft", async () => {
    server.use(
      alreadyOpen(),
      http.get("*/admin/sessions/ses-1", () => HttpResponse.json(session("IN_REVIEW"))),
    );
    queryClient.setQueryData(draftKey, null);
    const { result } = renderHook(() => useStartEditSession(), { wrapper });

    act(() => result.current.mutate(input));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.status).toBe("IN_REVIEW");
    expect(queryClient.getQueryData(draftKey)).toBeNull();
    expect(queryClient.getQueryState(draftKey)?.isInvalidated).toBe(true);
  });

  it("passes on other failures", async () => {
    server.use(http.post("*/admin/sessions", () => HttpResponse.json({}, { status: 403 })));
    const { result } = renderHook(() => useStartEditSession(), { wrapper });

    act(() => result.current.mutate(input));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("Only editors and above can edit content.");
  });
});
