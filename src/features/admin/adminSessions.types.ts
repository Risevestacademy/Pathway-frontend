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

export type ReviewDecision = "APPROVED" | "REJECTED" | "CHANGES_REQUESTED";

/** The longest review note the server accepts. */
export const REVIEW_NOTE_MAX_LENGTH = 2000;

export interface ReviewSessionInput {
  decision: ReviewDecision;
  note?: string;
}

export interface SessionReview {
  reviewId: string;
  /** Always null: the review covers the whole session. */
  revisionId: null;
  decision: ReviewDecision;
  note: string | null;
  sessionStatus: EditSessionStatus;
  createdAt: string;
}

export interface PublishResult {
  sessionId: string;
  status: EditSessionStatus;
  publishedAt: string;
  /** Temporary "new-<n>" ids and the real ids that replaced them. */
  idMap: Record<string, string>;
  published: { contentType: SessionContentType; contentId: string; realId: string }[];
}

/** A problem found in a session's changes. */
export interface DiffNotice {
  code: string;
  message: string;
  /** e.g. "steps". */
  section: string;
  entityId?: string;
  entityTitle?: string;
  learnersAffected?: number;
}

/** A raw value in a diff: a string, a list, a number and so on, held in `value`. */
export interface DiffValue {
  value: unknown;
}

export interface DiffFieldChange {
  field: string;
  label: string;
  /** Allowed to be null for a value that was empty before or is cleared. */
  before: DiffValue | null;
  after: DiffValue | null;
  /** Readable names, sent when the value is an id. */
  beforeLabel?: string;
  afterLabel?: string;
}

export interface DiffEntity {
  id: string;
  title: string;
}

export interface DiffSection {
  /** Several entries can share a section when different content types add to it. */
  section: string;
  contentType: SessionContentType;
  changed: { entityId: string; entityTitle: string; changes: DiffFieldChange[] }[];
  added: DiffEntity[];
  removed: DiffEntity[];
  moved: (DiffEntity & { fromOrder: number; toOrder: number })[];
}

export interface SessionDiff {
  sessionId: string;
  contextType: SessionContentType;
  contextId: string;
  contextTitle: string;
  /** Null while the session has not been submitted. */
  submittedBy: string | null;
  submittedAt: string | null;
  baseVersion: number;
  liveVersion: number;
  /** True when any revision is behind the live content. */
  stale: boolean;
  /** Hard stops: publishing would fail. */
  blockers: DiffNotice[];
  /** Warnings that don't stop approval. */
  advisories: DiffNotice[];
  sections: DiffSection[];
}

/**
 * One model's drafted change. The fields of `snapshot` depend on the content
 * type and are defined by the backend, so they aren't typed here.
 */
export interface SessionChange {
  contentType: SessionContentType;
  /** The model's id, or "new-<n>" for one created in this session. */
  contentId: string;
  snapshot: Record<string, unknown>;
}

export interface SessionSnapshot extends SessionChange {
  revisionId: string;
  updatedAt: string;
}

/** What's wrong with a saved change. A draft saves anyway; submit refuses it. */
export interface DraftWarning {
  contentType: SessionContentType;
  contentId: string;
  problems: string[];
}

export interface SavedDraft extends EditSession {
  validation: DraftWarning[];
}

/**
 * Opens a session on content that already exists. New careers are created with a
 * null contextId instead: see createCareerSession.
 */
export interface OpenEditSessionInput {
  contextType: SessionContentType;
  contextId: string;
}

/** A queue row: enough to list a session, not to review it (the diff does that). */
export interface ReviewQueueItem {
  id: string;
  contextType: SessionContentType;
  contextId: string;
  contextTitle: string;
  submittedAt: string;
  /** The session creator's display name, or null when their profile has none. */
  submittedBy: string | null;
  revisionCount: number;
  /** True when any revision is behind the live content, so it can't be approved. */
  stale: boolean;
}

export interface ReviewQueuePage {
  /** Oldest submission first. */
  sessions: ReviewQueueItem[];
  /** Null on the last page. */
  nextCursor: string | null;
}

/** A session that has been approved and is waiting to be published. */
export interface ApprovedSession extends ReviewQueueItem {
  approvedAt: string;
  /** The reviewer's display name, or null when their profile has none. */
  approvedBy: string | null;
}

export interface ApprovedPage {
  /** Oldest approval first. */
  sessions: ApprovedSession[];
  /** Null on the last page. */
  nextCursor: string | null;
}

/** A review decision as the author sees it. */
export interface LatestReview {
  decision: ReviewDecision;
  note: string | null;
  /** The reviewer's display name, or null when their profile has none. */
  reviewer: string | null;
  createdAt: string;
}

/** One of the signed-in person's own sessions for a piece of content. */
export interface MineSession {
  id: string;
  status: EditSessionStatus;
  createdAt: string;
  submittedAt: string | null;
  publishedAt: string | null;
  revisionCount: number;
  latestReview: LatestReview | null;
}

export interface SessionReviewRow extends LatestReview {
  id: string;
}
