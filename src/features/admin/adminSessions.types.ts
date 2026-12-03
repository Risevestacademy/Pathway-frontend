/**
 * Request and response shapes for /admin/sessions. An edit session holds the
 * drafts for one piece of content until they are reviewed and published. It is
 * unrelated to the sign-in session.
 */

export type SessionContentType =
  | "CAREER"
  | "PATHWAY"
  | "PATHWAY_STAGE"
  | "PATHWAY_STEP"
  | "PATHWAY_STEP_TASK"
  | "RESOURCE"
  | "SKILL"
  | "OUTLOOK"
  | "SOURCE"
  | "STAGE_QUIZ"
  | "QUIZ_QUESTION";

export type EditSessionStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "CHANGES_REQUESTED"
  | "PUBLISHED";

/** A revision's summary. Its snapshot is not included. */
export interface SessionRevision {
  id: string;
  contentType: SessionContentType;
  contentId: string;
  status: EditSessionStatus;
  /** The live version this revision was started from. */
  baseVersion: number;
  updatedAt: string;
}

export interface EditSession {
  id: string;
  contextType: SessionContentType;
  contextId: string;
  status: EditSessionStatus;
  createdById: string;
  /** True when this session created the career, so discarding it deletes the career too. */
  createdCareer: boolean;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  publishedAt: string | null;
  revisions: SessionRevision[];
}

/**
 * The answer from a rebase, which moves each draft's base to the live version
 * without merging the live changes into it.
 */
export interface RebaseResult {
  sessionId: string;
  /** False when no revision was behind, so nothing was written. */
  rebased: boolean;
  revisions: (SessionRevision & { wasStale: boolean })[];
}

/**
 * Opens a session on content that already exists. The API can also create new
 * content (a null contextId); new careers still use POST /admin/careers.
 */
export interface OpenEditSessionInput {
  contextType: SessionContentType;
  contextId: string;
}
