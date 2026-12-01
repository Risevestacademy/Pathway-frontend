import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  EditSessionError,
  fetchEditSession,
  fetchOpenDraftSession,
  openEditSession,
} from "../../../lib/api/adminSessions.api";
import { queryKeys } from "../../../lib/queryKeys";
import type { OpenEditSessionInput, SessionContentType } from "../adminSessions.types";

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
