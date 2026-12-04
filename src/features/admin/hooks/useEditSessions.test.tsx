import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { queryKeys } from "../../../lib/queryKeys";
import type { EditSession, EditSessionStatus, SessionChange } from "../adminSessions.types";
import {
  useDiscardEditSession,
  useEditSession,
  useOpenDraftSession,
  usePublishEditSession,
  useRebaseEditSession,
  useReviewQueue,
  useReviewEditSession,
  useSaveSessionDraft,
  useSessionDiff,
  useSessionSnapshots,
  useStartEditSession,
  useSubmitEditSession,
} from "./useEditSessions";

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
  createdCareer: false,
  createdAt: "2026-10-30T11:00:00.000Z",
  updatedAt: "2026-10-30T12:00:00.000Z",
  submittedAt: null,
  publishedAt: null,
  revisions: [],
});

const input = { contextType: "CAREER", contextId: "career-1" } as const;
const draftKey = queryKeys.admin.sessions.openDraft("CAREER", "career-1");
const detailKey = queryKeys.admin.sessions.detail("ses-1");
const diffKey = queryKeys.admin.sessions.diff("ses-1");
const snapshotsKey = queryKeys.admin.sessions.snapshots("ses-1");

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

const otherDraftKey = queryKeys.admin.sessions.openDraft("CAREER", "career-2");
const otherDraft = { ...session(), id: "ses-2", contextId: "career-2" };

const seedCache = () => {
  queryClient.setQueryData(draftKey, session());
  queryClient.setQueryData(detailKey, session());
  queryClient.setQueryData(diffKey, {});
  queryClient.setQueryData(snapshotsKey, []);
  queryClient.setQueryData(otherDraftKey, otherDraft);
  queryClient.setQueryData(queryKeys.admin.careers.list, []);
};

const isStale = (key: readonly unknown[]) => queryClient.getQueryState(key)?.isInvalidated;

describe("useDiscardEditSession", () => {
  it("forgets the discarded draft and refreshes the careers", async () => {
    server.use(
      http.delete("*/admin/sessions/ses-1", () =>
        HttpResponse.json({ message: "Draft discarded" }),
      ),
    );
    seedCache();
    const { result } = renderHook(() => useDiscardEditSession(), { wrapper });

    act(() => result.current.mutate("ses-1"));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queryClient.getQueryData(draftKey)).toBeNull();
    expect(queryClient.getQueryState(detailKey)).toBeUndefined();
    expect(queryClient.getQueryState(diffKey)).toBeUndefined();
    expect(queryClient.getQueryState(snapshotsKey)).toBeUndefined();
    expect(queryClient.getQueryData(otherDraftKey)).toEqual(otherDraft);
    // Discarding the draft of a new career deletes the career too.
    expect(isStale(queryKeys.admin.careers.list)).toBe(true);
  });

  it("keeps the draft but marks it out of date when the server refuses", async () => {
    server.use(
      http.delete("*/admin/sessions/ses-1", () =>
        HttpResponse.json({ code: "INVALID_SESSION_STATE" }, { status: 409 }),
      ),
    );
    seedCache();
    const { result } = renderHook(() => useDiscardEditSession(), { wrapper });

    act(() => result.current.mutate("ses-1"));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(queryClient.getQueryData(draftKey)).toEqual(session());
    expect(isStale(draftKey)).toBe(true);
    expect(isStale(detailKey)).toBe(true);
    expect(isStale(queryKeys.admin.careers.list)).toBe(false);
  });
});

describe("useRebaseEditSession", () => {
  const answer = (rebased: boolean) =>
    http.post("*/admin/sessions/ses-1/rebase", () =>
      HttpResponse.json({ sessionId: "ses-1", rebased, revisions: [] }),
    );

  it("refreshes the sessions once the draft has moved", async () => {
    server.use(answer(true));
    seedCache();
    const { result } = renderHook(() => useRebaseEditSession(), { wrapper });

    act(() => result.current.mutate("ses-1"));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.rebased).toBe(true);
    expect(isStale(draftKey)).toBe(true);
    expect(isStale(detailKey)).toBe(true);
  });

  it("leaves the cache alone when the draft was already up to date", async () => {
    server.use(answer(false));
    seedCache();
    const { result } = renderHook(() => useRebaseEditSession(), { wrapper });

    act(() => result.current.mutate("ses-1"));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(isStale(draftKey)).toBe(false);
    expect(isStale(detailKey)).toBe(false);
  });

  it("marks the sessions out of date when the server refuses", async () => {
    server.use(
      http.post("*/admin/sessions/ses-1/rebase", () =>
        HttpResponse.json({ code: "INVALID_SESSION_STATE" }, { status: 409 }),
      ),
    );
    seedCache();
    const { result } = renderHook(() => useRebaseEditSession(), { wrapper });

    act(() => result.current.mutate("ses-1"));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(isStale(detailKey)).toBe(true);
  });
});

const publicCareerKey = queryKeys.careers.detail("career-1");
const publicPathwayKey = queryKeys.pathway("career-1");

const seedLiveContent = () => {
  seedCache();
  queryClient.setQueryData(publicCareerKey, {});
  queryClient.setQueryData(publicPathwayKey, {});
};

interface WorkflowCase {
  name: string;
  path: string;
  answer: object;
  useAction: () => { isSuccess: boolean; isError: boolean; run: () => void };
  changesLiveContent: boolean;
}

describe.each<WorkflowCase>([
  {
    name: "useSubmitEditSession",
    path: "submit",
    answer: session("IN_REVIEW"),
    useAction: () => {
      const { mutate, isSuccess, isError } = useSubmitEditSession();
      return { isSuccess, isError, run: () => mutate("ses-1") };
    },
    changesLiveContent: false,
  },
  {
    name: "useReviewEditSession",
    path: "review",
    answer: { reviewId: "review-1", sessionStatus: "APPROVED" },
    useAction: () => {
      const { mutate, isSuccess, isError } = useReviewEditSession();
      return { isSuccess, isError, run: () => mutate({ sessionId: "ses-1", decision: "APPROVED" }) };
    },
    changesLiveContent: false,
  },
  {
    name: "usePublishEditSession",
    path: "publish",
    answer: { sessionId: "ses-1", status: "PUBLISHED", idMap: {}, published: [] },
    useAction: () => {
      const { mutate, isSuccess, isError } = usePublishEditSession();
      return { isSuccess, isError, run: () => mutate("ses-1") };
    },
    changesLiveContent: true,
  },
])("$name", ({ path, answer, useAction, changesLiveContent }) => {
  const respond = (body: object, status = 200) =>
    http.post(`*/admin/sessions/ses-1/${path}`, () => HttpResponse.json(body, { status }));

  it("re-fetches the sessions, and the live content only when it changed", async () => {
    server.use(respond(answer));
    seedLiveContent();
    const { result } = renderHook(useAction, { wrapper });

    act(() => result.current.run());

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(isStale(detailKey)).toBe(true);
    expect(isStale(draftKey)).toBe(true);
    expect(isStale(diffKey)).toBe(true);
    expect(isStale(queryKeys.admin.careers.list)).toBe(changesLiveContent);
    expect(isStale(publicCareerKey)).toBe(changesLiveContent);
    expect(isStale(publicPathwayKey)).toBe(changesLiveContent);
  });

  it("re-fetches the sessions when the server refuses", async () => {
    server.use(respond({ code: "INVALID_SESSION_STATE" }, 409));
    seedLiveContent();
    const { result } = renderHook(useAction, { wrapper });

    act(() => result.current.run());

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(isStale(detailKey)).toBe(true);
    expect(isStale(publicCareerKey)).toBe(false);
  });
});

describe("useSessionDiff", () => {
  it("loads the changes in a session", async () => {
    const diff = { sessionId: "ses-1", sections: [] };
    server.use(http.get("*/admin/sessions/ses-1/diff", () => HttpResponse.json(diff)));

    const { result } = renderHook(() => useSessionDiff("ses-1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(diff);
  });

  it("waits for a session id before asking", () => {
    const { result } = renderHook(() => useSessionDiff(undefined), { wrapper });

    expect(result.current.fetchStatus).toBe("idle");
  });
});

/** A server that keeps the draft the way the real one does: each save replaces it. */
function draftServer(initial: SessionChange[]) {
  const store = { saved: initial, saves: 0 };
  server.use(
    http.get("*/admin/sessions/ses-1/snapshots", () =>
      HttpResponse.json({ sessionId: "ses-1", snapshots: store.saved }),
    ),
    http.post("*/admin/sessions/ses-1/draft", async ({ request }) => {
      store.saved = ((await request.json()) as { changes: SessionChange[] }).changes;
      store.saves += 1;
      return HttpResponse.json({ ...session(), validation: [] });
    }),
  );
  return store;
}

const stepChange: SessionChange = {
  contentType: "PATHWAY_STEP",
  contentId: "step-1",
  snapshot: { mark: "step" },
};
const resourceChange: SessionChange = {
  contentType: "RESOURCE",
  contentId: "res-1",
  snapshot: { mark: "resource" },
};

describe("useSessionSnapshots", () => {
  it("loads what has been saved", async () => {
    draftServer([stepChange]);

    const { result } = renderHook(() => useSessionSnapshots("ses-1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([stepChange]);
  });
});

describe("useSaveSessionDraft", () => {
  it("sends the saved changes along with the new one", async () => {
    // Extra fields from a snapshot read are not sent back.
    const store = draftServer([
      { ...stepChange, revisionId: "rev-1", updatedAt: "2026-10-30T12:00:00.000Z" } as SessionChange,
    ]);
    seedCache();
    const { result } = renderHook(() => useSaveSessionDraft(), { wrapper });

    act(() => result.current.mutate({ sessionId: "ses-1", changes: [resourceChange] }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(store.saved).toEqual([stepChange, resourceChange]);
    expect(isStale(snapshotsKey)).toBe(true);
    expect(isStale(diffKey)).toBe(true);
  });

  it("removes the changes that were taken back", async () => {
    const store = draftServer([stepChange, resourceChange]);
    const { result } = renderHook(() => useSaveSessionDraft(), { wrapper });

    act(() => result.current.mutate({ sessionId: "ses-1", changes: [], drop: [stepChange] }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(store.saved).toEqual([resourceChange]);
  });

  it("keeps both of two saves made in quick succession", async () => {
    const store = draftServer([]);
    const { result } = renderHook(() => useSaveSessionDraft(), { wrapper });

    act(() => {
      result.current.mutate({ sessionId: "ses-1", changes: [stepChange] });
      result.current.mutate({ sessionId: "ses-1", changes: [resourceChange] });
    });

    await waitFor(() => expect(store.saves).toBe(2));
    expect(store.saved).toEqual([stepChange, resourceChange]);
  });

  it("saves nothing when the saved changes can't be read", async () => {
    const store = draftServer([stepChange]);
    server.use(
      http.get("*/admin/sessions/ses-1/snapshots", () => HttpResponse.json({}, { status: 500 })),
    );
    const { result } = renderHook(() => useSaveSessionDraft(), { wrapper });

    act(() => result.current.mutate({ sessionId: "ses-1", changes: [resourceChange] }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(store.saves).toBe(0);
  });
});

/** jsdom has no Web Locks, so this stands in: one holder per name, in order. */
function stubWebLocks() {
  const queues = new Map<string, Promise<unknown>>();
  const request = (name: string, task: () => Promise<unknown>) => {
    const run = (queues.get(name) ?? Promise.resolve()).then(task);
    queues.set(
      name,
      run.catch(() => undefined),
    );
    return run;
  };
  Object.defineProperty(navigator, "locks", { value: { request }, configurable: true });
}

describe("useSaveSessionDraft in two tabs", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "locks");
  });

  /** A tab has its own cache and mutation queue. */
  const openTab = () => {
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const tabWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    return renderHook(() => useSaveSessionDraft(), { wrapper: tabWrapper }).result;
  };

  it("keeps both tabs' changes", async () => {
    stubWebLocks();
    const store = draftServer([]);
    const first = openTab();
    const second = openTab();

    act(() => {
      first.current.mutate({ sessionId: "ses-1", changes: [stepChange] });
      second.current.mutate({ sessionId: "ses-1", changes: [resourceChange] });
    });

    await waitFor(() => expect(store.saves).toBe(2));
    expect(store.saved).toEqual(expect.arrayContaining([stepChange, resourceChange]));
    expect(store.saved).toHaveLength(2);
  });

  it("still saves in a browser without Web Locks", async () => {
    const store = draftServer([]);
    const tab = openTab();

    act(() => tab.current.mutate({ sessionId: "ses-1", changes: [stepChange] }));

    await waitFor(() => expect(tab.current.isSuccess).toBe(true));
    expect(store.saved).toEqual([stepChange]);
  });
});

describe("useReviewQueue", () => {
  const row = (id: string) => ({
    id,
    contextType: "CAREER",
    contextId: "career-1",
    contextTitle: "Data Analyst",
    submittedAt: "2026-12-03T13:34:14.731Z",
    submittedBy: "user-1",
    revisionCount: 1,
    stale: false,
  });

  it("loads further pages with the cursor until there are none", async () => {
    server.use(
      http.get("*/admin/sessions/in-review", ({ request }) =>
        new URL(request.url).searchParams.get("cursor") === "next-1"
          ? HttpResponse.json({ sessions: [row("ses-2")], nextCursor: null })
          : HttpResponse.json({ sessions: [row("ses-1")], nextCursor: "next-1" }),
      ),
    );

    const { result } = renderHook(() => useReviewQueue(), { wrapper });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
    expect(result.current.data?.map(({ id }) => id)).toEqual(["ses-1", "ses-2"]);
  });
});
