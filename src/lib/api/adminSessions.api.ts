import { isAxiosError } from "axios";
import { api } from "./axios";
import type {
  ApprovedPage,
  EditSession,
  OpenEditSessionInput,
  PublishResult,
  RebaseResult,
  ReviewQueuePage,
  ReviewSessionInput,
  SavedDraft,
  SessionChange,
  SessionContentType,
  MineSession,
  SessionDiff,
  SessionReview,
  SessionReviewRow,
  SessionSnapshot,
} from "../../features/admin/adminSessions.types";

/** An error from an edit session request, with the server's code so a screen can act on it. */
export class EditSessionError extends Error {
  readonly status?: number;
  /** e.g. SESSION_ALREADY_OPEN or SESSION_NOT_FOUND. */
  readonly code?: string;
  /** For SESSION_ALREADY_OPEN: the session to resume. */
  readonly sessionId?: string;
  /** The server's extra context, e.g. what blocked a submit. Its shape depends on the code. */
  readonly details?: unknown;
  /** For a rejected request body: field paths and what is wrong with each. */
  readonly fields?: Record<string, string | string[]>;

  constructor(
    message: string,
    extra: {
      status?: number;
      code?: string;
      sessionId?: string;
      details?: unknown;
      fields?: Record<string, string | string[]>;
    } = {},
  ) {
    super(message);
    this.name = "EditSessionError";
    this.status = extra.status;
    this.code = extra.code;
    this.sessionId = extra.sessionId;
    this.details = extra.details;
    this.fields = extra.fields;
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
    | {
        code?: unknown;
        details?: { sessionId?: unknown };
        fields?: Record<string, string | string[]>;
      }
    | undefined;
  const code = typeof body?.code === "string" ? body.code : undefined;
  const sessionId =
    typeof body?.details?.sessionId === "string" ? body.details.sessionId : undefined;

  const message =
    (code && messages.byCode?.[code]) ||
    messages.byStatus?.[status] ||
    SHARED_BY_STATUS[status] ||
    messages.fallback;

  return new EditSessionError(message, {
    status,
    code,
    sessionId,
    details: body?.details,
    fields: body?.fields,
  });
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

/** A result body, possibly wrapped in `data`, recognised by a field it must have. */
function requireResult<T>(body: unknown, field: keyof T & string): T {
  const value =
    typeof body === "object" && body !== null && "data" in body ? body.data : body;
  if (typeof value === "object" && value !== null && field in value) return value as T;
  throw new Error(`The response has no ${field}.`);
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
    return requireResult<RebaseResult>(data, "rebased");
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

/**
 * POST /admin/sessions/{sessionId}/submit. Editors and above. Moves the draft and
 * all its revisions to review, or none of them.
 */
export async function submitEditSession(sessionId: string): Promise<EditSession> {
  try {
    const { data } = await api.post<unknown>(
      `/admin/sessions/${encodeURIComponent(sessionId)}/submit`,
    );
    return requireSession(data);
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t submit this draft. Please try again.",
      byCode: {
        VALIDATION_FAILED: "Some changes are incomplete. Fix them and submit again.",
        PLAN_BLOCKED: "Something is blocking these changes. Check the blockers and try again.",
        SESSION_STALE:
          "The live content has changed. Update your draft to the latest version first.",
        INVALID_SESSION_STATE: "Only a draft with saved changes can be submitted.",
      },
      byStatus: { 404: "This draft no longer exists." },
    });
  }
}

/**
 * POST /admin/sessions/{sessionId}/review. Reviewers and above; only admins may
 * review their own. Approving publishes nothing.
 */
export async function reviewEditSession(
  sessionId: string,
  input: ReviewSessionInput,
): Promise<SessionReview> {
  try {
    const { data } = await api.post<unknown>(
      `/admin/sessions/${encodeURIComponent(sessionId)}/review`,
      input,
    );
    return requireResult<SessionReview>(data, "sessionStatus");
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t save your review. Please try again.",
      byCode: {
        SELF_REVIEW_NOT_ALLOWED: "You can’t review your own changes. Ask another reviewer.",
        INVALID_SESSION_STATE: "These changes are no longer waiting for review.",
        SESSION_STALE:
          "The live content has changed, so this can’t be approved. Request changes instead.",
      },
      byStatus: {
        400: "Check your decision and note, then try again. Notes can be up to 2,000 characters.",
        403: "Only reviewers and above can review changes.",
        404: "These changes no longer exist.",
      },
    });
  }
}

/**
 * POST /admin/sessions/{sessionId}/publish. Publishers and above. Applies every
 * approved revision to the live content, or none of them.
 */
export async function publishEditSession(sessionId: string): Promise<PublishResult> {
  try {
    const { data } = await api.post<unknown>(
      `/admin/sessions/${encodeURIComponent(sessionId)}/publish`,
    );
    return requireResult<PublishResult>(data, "idMap");
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t publish these changes. Please try again.",
      byCode: {
        INVALID_SESSION_STATE: "Only approved changes can be published.",
        SESSION_STALE:
          "The live content has changed since approval, so this can’t be published.",
        PLAN_BLOCKED:
          "Something is blocking these changes. Check the blockers before publishing.",
      },
      byStatus: {
        403: "Only publishers and above can publish changes.",
        404: "These changes no longer exist.",
      },
    });
  }
}

/**
 * GET /admin/sessions/{sessionId}/diff. The creator, or a reviewer and above.
 * What the session would change, worked out the same way submit, review and
 * publish do it.
 */
export async function fetchSessionDiff(sessionId: string): Promise<SessionDiff> {
  try {
    const { data } = await api.get<unknown>(
      `/admin/sessions/${encodeURIComponent(sessionId)}/diff`,
    );
    return requireResult<SessionDiff>(data, "sections");
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t load the changes. Please try again.",
      byStatus: {
        403: "Only the person who made these changes, or a reviewer, can see them.",
        404: "These changes no longer exist.",
      },
    });
  }
}

/**
 * POST /admin/sessions/{sessionId}/draft. Editors and above. `changes` is the
 * whole draft: a saved revision left out of it is deleted. Live content is not
 * touched.
 */
export async function saveSessionDraft(
  sessionId: string,
  changes: SessionChange[],
): Promise<SavedDraft> {
  try {
    const { data } = await api.post<unknown>(
      `/admin/sessions/${encodeURIComponent(sessionId)}/draft`,
      { changes },
    );
    const draft = requireResult<SavedDraft>(data, "revisions");
    return { ...draft, validation: draft.validation ?? [] };
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t save your draft. Please try again.",
      byCode: {
        UNSUPPORTED_CONTENT_TYPE: "This kind of content can’t be edited yet.",
        INVALID_SESSION_STATE: "These changes are no longer a draft, so they can’t be edited.",
      },
      byStatus: {
        400: "We couldn’t save these changes. Check them and try again.",
        404: "This draft no longer exists.",
      },
    });
  }
}

/**
 * GET /admin/sessions/mine. Editors and above. The signed-in person's own
 * sessions for this content in every status, newest first, each with its latest
 * review.
 */
export async function fetchMySessions(
  contextType: SessionContentType,
  contextId: string,
): Promise<MineSession[]> {
  try {
    const { data } = await api.get<unknown>("/admin/sessions/mine", {
      params: { contextType, contextId },
    });
    return requireResult<{ sessions: MineSession[] }>(data, "sessions").sessions;
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t check your earlier drafts. Please try again.",
    });
  }
}

/**
 * GET /admin/sessions/{sessionId}/reviews. The creator, or a reviewer and above.
 * Every review of a session, newest first.
 */
export async function fetchSessionReviews(sessionId: string): Promise<SessionReviewRow[]> {
  try {
    const { data } = await api.get<unknown>(
      `/admin/sessions/${encodeURIComponent(sessionId)}/reviews`,
    );
    return requireResult<{ reviews: SessionReviewRow[] }>(data, "reviews").reviews;
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t load the reviews. Please try again.",
      byStatus: {
        403: "Only the person who made this draft, or a reviewer, can see its reviews.",
        404: "This draft no longer exists.",
      },
    });
  }
}

/**
 * GET /admin/sessions/{sessionId}/snapshots. The creator, or a reviewer and
 * above. What was saved, one per changed model, to resume editing from.
 */
export async function fetchSessionSnapshots(sessionId: string): Promise<SessionSnapshot[]> {
  try {
    const { data } = await api.get<unknown>(
      `/admin/sessions/${encodeURIComponent(sessionId)}/snapshots`,
    );
    return requireResult<{ snapshots: SessionSnapshot[] }>(data, "snapshots").snapshots;
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t load your saved changes. Please try again.",
      byStatus: {
        403: "Only the person who made this draft, or a reviewer, can open it.",
        404: "This draft no longer exists.",
      },
    });
  }
}

/**
 * GET /admin/sessions/in-review. Reviewers and above. One page of the sessions
 * waiting for review. The server's default limit is 20 and its maximum 100.
 */
export async function fetchReviewQueue(
  params: { limit?: number; cursor?: string } = {},
): Promise<ReviewQueuePage> {
  try {
    const { data } = await api.get<unknown>("/admin/sessions/in-review", { params });
    const page = requireResult<ReviewQueuePage>(data, "sessions");
    return { sessions: page.sessions, nextCursor: page.nextCursor || null };
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t load the review queue. Please try again.",
      byStatus: { 403: "Only reviewers and above can see the review queue." },
    });
  }
}

/**
 * GET /admin/sessions/approved. Publishers and above. One page of the sessions
 * waiting to be published.
 */
export async function fetchApprovedSessions(
  params: { limit?: number; cursor?: string } = {},
): Promise<ApprovedPage> {
  try {
    const { data } = await api.get<unknown>("/admin/sessions/approved", { params });
    const page = requireResult<ApprovedPage>(data, "sessions");
    return { sessions: page.sessions, nextCursor: page.nextCursor || null };
  } catch (error) {
    throw toSessionError(error, {
      fallback: "We couldn’t check for approved changes. Please try again.",
      byStatus: { 403: "Only publishers and admins can publish." },
    });
  }
}
