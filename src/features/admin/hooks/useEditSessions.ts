import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  EditSessionError,
  discardEditSession,
  fetchApprovedSessions,
  fetchEditSession,
  fetchOpenDraftSession,
  fetchMySessions,
  fetchReviewQueue,
  fetchSessionReviews,
  fetchSessionDiff,
  fetchSessionSnapshots,
  openEditSession,
  publishEditSession,
  rebaseEditSession,
  reviewEditSession,
  saveSessionDraft,
  submitEditSession,
} from "../../../lib/api/adminSessions.api";
import { queryKeys } from "../../../lib/queryKeys";
import { mergeChanges } from "../adminSessions.changes";
import type {
  EditSession,
  OpenEditSessionInput,
  ReviewSessionInput,
  SessionChange,
  SessionContentType,
} from "../adminSessions.types";

/** The signed-in person's unsaved draft for this content; `data` is null when there is none. */
export function useOpenDraftSession(
  contextType: SessionContentType,
  contextId: string | undefined,
) {
  return useQuery({
    queryKey: queryKeys.admin.sessions.openDraft(contextType, contextId ?? ""),
    queryFn: () => fetchOpenDraftSession(contextType, contextId ?? ""),
    enabled: Boolean(contextId),
  });
}

/** The signed-in person's own sessions for this content, newest first. */
export function useMySessions(contextType: SessionContentType, contextId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.sessions.mine(contextType, contextId ?? ""),
    queryFn: () => fetchMySessions(contextType, contextId ?? ""),
    // Newest first whatever order the server answers in: callers read the first.
    select: (sessions) =>
      [...sessions].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    enabled: Boolean(contextId),
  });
}

/** Every review of a session, newest first. */
export function useSessionReviews(sessionId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.admin.sessions.reviews(sessionId ?? ""),
    queryFn: () => fetchSessionReviews(sessionId ?? ""),
    enabled: enabled && Boolean(sessionId),
  });
}

export function useEditSession(sessionId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.sessions.detail(sessionId ?? ""),
    queryFn: () => fetchEditSession(sessionId ?? ""),
    enabled: Boolean(sessionId),
  });
}

/** What a session would change, with anything blocking it. */
export function useSessionDiff(sessionId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.sessions.diff(sessionId ?? ""),
    queryFn: () => fetchSessionDiff(sessionId ?? ""),
    enabled: Boolean(sessionId),
  });
}

/** Sessions waiting for review, oldest first. `data` is every page loaded so far. */
export function useReviewQueue({ enabled = true }: { enabled?: boolean } = {}) {
  return useInfiniteQuery({
    enabled,
    queryKey: queryKeys.admin.sessions.reviewQueue,
    queryFn: ({ pageParam }) => fetchReviewQueue({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: ({ pages }) => pages.flatMap((page) => page.sessions),
  });
}

/** Sessions approved and not yet published, oldest approval first. Publishers and above. */
export function useApprovedQueue() {
  return useInfiniteQuery({
    queryKey: queryKeys.admin.sessions.approvedQueue,
    queryFn: ({ pageParam }) => fetchApprovedSessions({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: ({ pages }) => pages.flatMap((page) => page.sessions),
  });
}

/** The oldest approved session for this content, reading pages until it turns up. */
async function findApprovedSession(contextId: string) {
  let cursor: string | undefined;
  do {
    const page = await fetchApprovedSessions({ limit: 100, cursor });
    const found = page.sessions.find((s) => s.contextId === contextId);
    if (found) return found;
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return null;
}

/** This content's changes that are ready to publish; `data` is null when there are none. */
export function useApprovedSession(contextId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.sessions.approved(contextId ?? ""),
    queryFn: () => findApprovedSession(contextId ?? ""),
    enabled: Boolean(contextId),
  });
}

/** Opens a session, or returns the one the server says is already open. */
async function startEditSession(input: OpenEditSessionInput) {
  try {
    return await openEditSession(input);
  } catch (error) {
    if (
      error instanceof EditSessionError &&
      error.code === "SESSION_ALREADY_OPEN" &&
      error.sessionId
    ) {
      return fetchEditSession(error.sessionId);
    }
    throw error;
  }
}

/**
 * Starts or resumes editing. The returned session may no longer be a draft (e.g.
 * it is in review), so check its status before offering to edit.
 */
export function useStartEditSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startEditSession,
    onSuccess: (session, { contextType, contextId }) => {
      queryClient.setQueryData(queryKeys.admin.sessions.detail(session.id), session);
      const draftKey = queryKeys.admin.sessions.openDraft(contextType, contextId);
      if (session.status === "DRAFT") {
        queryClient.setQueryData(draftKey, session);
      } else {
        void queryClient.invalidateQueries({ queryKey: draftKey });
      }
    },
  });
}

/** Discards a draft session. Mutate with the session id. */
export function useDiscardEditSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => discardEditSession(sessionId),
    onSuccess: (_, sessionId) => {
      queryClient.setQueriesData<EditSession | null>(
        { queryKey: queryKeys.admin.sessions.openDrafts },
        (draft) => (draft?.id === sessionId ? null : draft),
      );
      // Removed, not refreshed: asking for it again would be a 404.
      queryClient.removeQueries({ queryKey: queryKeys.admin.sessions.detail(sessionId) });
      queryClient.removeQueries({ queryKey: queryKeys.admin.sessions.diff(sessionId) });
      queryClient.removeQueries({ queryKey: queryKeys.admin.sessions.snapshots(sessionId) });
      // The server also deletes a draft career that this session created.
      return queryClient.invalidateQueries({ queryKey: queryKeys.admin.careers.all });
    },
    // A 404 or 409 means what is on screen is out of date.
    onError: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.sessions.all }),
  });
}

/** Moves a draft session onto the live version. Mutate with the session id. */
export function useRebaseEditSession() {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.sessions.all });
  return useMutation({
    mutationFn: (sessionId: string) => rebaseEditSession(sessionId),
    onSuccess: ({ rebased }) => (rebased ? refresh() : undefined),
    onError: refresh,
  });
}

/**
 * Re-fetches every session query. Used after a workflow action, successful or
 * not, so the status comes from the server rather than from the action's answer.
 */
function useRefreshSessions() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.sessions.all });
}

/** Sends a draft for review. Mutate with the session id. */
export function useSubmitEditSession() {
  const refresh = useRefreshSessions();
  return useMutation({
    mutationFn: (sessionId: string) => submitEditSession(sessionId),
    onSettled: refresh,
  });
}

/** Records a review decision. */
export function useReviewEditSession() {
  const refresh = useRefreshSessions();
  return useMutation({
    mutationFn: ({ sessionId, ...input }: ReviewSessionInput & { sessionId: string }) =>
      reviewEditSession(sessionId, input),
    onSettled: refresh,
  });
}

/** Publishes approved changes. Mutate with the session id. */
export function usePublishEditSession() {
  const queryClient = useQueryClient();
  const refresh = useRefreshSessions();
  return useMutation({
    mutationFn: (sessionId: string) => publishEditSession(sessionId),
    // The live content changed, for admins and learners alike.
    onSuccess: () =>
      Promise.all(
        [
          queryKeys.admin.careers.all,
          queryKeys.careers.all,
          queryKeys.careers.details,
          queryKeys.pathways,
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ),
    onSettled: refresh,
  });
}

/** What has been saved in a session, to fill the form from when resuming. */
export function useSessionSnapshots(sessionId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.admin.sessions.snapshots(sessionId ?? ""),
    queryFn: () => fetchSessionSnapshots(sessionId ?? ""),
    enabled: Boolean(sessionId),
  });
}

interface DraftEdits {
  sessionId: string;
  /** Only the models that were edited. */
  changes: SessionChange[];
  /** Saved changes to take back, e.g. a model returned to its live values. */
  drop?: Pick<SessionChange, "contentType" | "contentId">[];
}

/**
 * Runs `task` while no other tab of this browser is saving the same draft. A
 * browser without Web Locks just runs it.
 */
function withDraftLock<T>(sessionId: string, task: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request(`session-draft-${sessionId}`, task) : task();
}

/**
 * Saves edits into a session's draft. The saved changes are read first and sent
 * again, because a save replaces the whole draft. Another browser or device can
 * still overwrite them: only the server could prevent that.
 */
export function useSaveSessionDraft() {
  const refresh = useRefreshSessions();
  return useMutation({
    // One at a time, so a save can't overwrite the one before it.
    scope: { id: "session-draft" },
    mutationFn: ({ sessionId, changes, drop }: DraftEdits) =>
      withDraftLock(sessionId, async () => {
        const saved = await fetchSessionSnapshots(sessionId);
        const merged = mergeChanges(saved, changes, drop);
        // The server refuses an empty draft; discarding is the way to empty one.
        if (merged.length === 0) {
          throw new EditSessionError(
            "Nothing would be left in your draft. Use Discard draft to drop it instead.",
          );
        }
        return saveSessionDraft(sessionId, merged);
      }),
    onSettled: refresh,
  });
}
