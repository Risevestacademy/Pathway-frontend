import { isAxiosError } from "axios";
import { api } from "./axios";
import type {
  EditSession,
  OpenEditSessionInput,
  RebaseResult,
  SessionContentType,
} from "../../features/admin/adminSessions.types";

/** An error from an edit session request, with the server's code so a screen can act on it. */
export class EditSessionError extends Error {
  readonly status?: number;
  /** e.g. SESSION_ALREADY_OPEN or SESSION_NOT_FOUND. */
  readonly code?: string;
  /** For SESSION_ALREADY_OPEN: the session to resume. */
  readonly sessionId?: string;

  constructor(
    message: string,
    extra: { status?: number; code?: string; sessionId?: string } = {},
  ) {
    super(message);
    this.name = "EditSessionError";
    this.status = extra.status;
    this.code = extra.code;
    this.sessionId = extra.sessionId;
  }
}

interface ErrorMessages {
  /** Used when nothing more specific applies. */
  fallback: string;
  byCode?: Record<string, string>;
  byStatus?: Record<number, string>;
}

const SHARED_BY_STATUS: Record<number, string> = {
  401: "Your session has expired. Sign in again to continue.",
  403: "Only editors and above can edit content.",
};

/** A documented code wins over the status; anything else gets the fallback. */
function toSessionError(error: unknown, messages: ErrorMessages): EditSessionError {
  if (!isAxiosError(error)) return new EditSessionError(messages.fallback);
  if (!error.response) {
    return new EditSessionError(
      "We couldn’t reach the server. Check your connection and try again.",
    );
  }

  const { status } = error.response;
  const body = error.response.data as
    | { code?: unknown; details?: { sessionId?: unknown } }
    | undefined;
  const code = typeof body?.code === "string" ? body.code : undefined;
  const sessionId =
    typeof body?.details?.sessionId === "string" ? body.details.sessionId : undefined;

  const message =
    (code && messages.byCode?.[code]) ||
    messages.byStatus?.[status] ||
    SHARED_BY_STATUS[status] ||
    messages.fallback;

  return new EditSessionError(message, { status, code, sessionId });
}

/**
 * The session in a response body, which may be wrapped in `data`. Null when the
 * server says there is none; throws on anything that isn't a session.
 */
function readSession(body: unknown): EditSession | null {
  const value =
    typeof body === "object" && body !== null && "data" in body ? body.data : body;
  if (value === null || value === "") return null;
  if (typeof value === "object" && "id" in value) return value as EditSession;
  throw new Error("The response is not an edit session.");
}

function requireSession(body: unknown): EditSession {
  const session = readSession(body);
  if (!session) throw new Error("The response is not an edit session.");
  return session;
}

/**
 * POST /admin/sessions. Editors and above. A person has at most one open session
 * per piece of content: a second one is a 409 SESSION_ALREADY_OPEN that names
 * the first.
 */
export async function openEditSession(input: OpenEditSessionInput): Promise<EditSession> {
  try {
    const { data } = await api.post<unknown>("/admin/sessions", input);
    return requireSession(data);
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t start editing. Please try again.",
      byCode: {
        SESSION_ALREADY_OPEN: "You already have an open draft for this.",
        UNSUPPORTED_CONTENT_TYPE: "This kind of content can’t be edited yet.",
      },
      byStatus: { 404: "This content no longer exists." },
    });
  }
}

/**
 * GET /admin/sessions. Editors and above. The signed-in person's open draft for
 * this content, or null when they have none.
 */
export async function fetchOpenDraftSession(
  contextType: SessionContentType,
  contextId: string,
): Promise<EditSession | null> {
  try {
    const { data } = await api.get<unknown>("/admin/sessions", {
      params: { contextType, contextId },
    });
    return readSession(data);
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t check for an unsaved draft. Please try again.",
    });
  }
}

/**
 * GET /admin/sessions/{sessionId}. The creator, or a reviewer and above. The
 * session with its revision summaries.
 */
export async function fetchEditSession(sessionId: string): Promise<EditSession> {
  try {
    const { data } = await api.get<unknown>(
      `/admin/sessions/${encodeURIComponent(sessionId)}`,
    );
    return requireSession(data);
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t load this draft. Please try again.",
      byStatus: {
        403: "Only the person who made this draft, or a reviewer, can open it.",
        404: "This draft no longer exists.",
      },
    });
  }
}

/**
 * DELETE /admin/sessions/{sessionId}. Editors and above. Discards a draft
 * session and its revisions. If the session created a career that is still a
 * draft, the career is deleted too.
 */
export async function discardEditSession(sessionId: string): Promise<void> {
  try {
    await api.delete(`/admin/sessions/${encodeURIComponent(sessionId)}`);
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t discard this draft. Please try again.",
      byCode: { INVALID_SESSION_STATE: "Only a draft can be discarded." },
      byStatus: { 404: "This draft no longer exists." },
    });
  }
}

function requireRebaseResult(body: unknown): RebaseResult {
  const value =
    typeof body === "object" && body !== null && "data" in body ? body.data : body;
  if (typeof value === "object" && value !== null && "rebased" in value) {
    return value as RebaseResult;
  }
  throw new Error("The response is not a rebase result.");
}

/**
 * POST /admin/sessions/{sessionId}/rebase. The creator only, admins included.
 * Moves a draft's base to the live version. It does not merge: the editor's
 * snapshots are kept as they are, so they should be checked against the live
 * content before submitting.
 */
export async function rebaseEditSession(sessionId: string): Promise<RebaseResult> {
  try {
    const { data } = await api.post<unknown>(
      `/admin/sessions/${encodeURIComponent(sessionId)}/rebase`,
    );
    return requireRebaseResult(data);
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t update this draft to the latest version. Please try again.",
      byCode: {
        NOT_SESSION_CREATOR:
          "Only the person who made this draft can update it to the latest version.",
        INVALID_SESSION_STATE: "Only a draft can be updated to the latest version.",
      },
      byStatus: { 404: "This draft no longer exists." },
    });
  }
}
