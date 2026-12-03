import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  EditSessionError,
  discardEditSession,
  fetchEditSession,
  fetchOpenDraftSession,
  fetchSessionDiff,
  openEditSession,
  publishEditSession,
  rebaseEditSession,
  reviewEditSession,
  submitEditSession,
} from "../../../lib/api/adminSessions.api";
import { queryKeys } from "../../../lib/queryKeys";
import type {
  EditSession,
  OpenEditSessionInput,
  ReviewSessionInput,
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
