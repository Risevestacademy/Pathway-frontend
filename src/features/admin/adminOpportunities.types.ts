import type {
  OpportunityStatus,
  OpportunityType,
} from "../opportunities/opportunities.type";

export type { OpportunityStatus, OpportunityType };

/** Where a listing is in review. Only VERIFIED listings are public. */
export type OpportunityVerification = "DRAFT" | "VERIFIED" | "WITHDRAWN";

/** A row of GET /admin/opportunities. */
export interface AdminOpportunityListItem {
  id: string;
  title: string;
  type: OpportunityType;
  organisation: string;
  location: string;
  /** Derived from the deadline: no deadline is ROLLING. */
  status: OpportunityStatus;
  deadline: string | null;
  /** True for a rolling listing, which has no deadline. */
  deadlineUnknown: boolean;
  verification: OpportunityVerification;
  verifier: { id: string; name: string | null } | null;
  verifiedAt: string | null;
  lastCheckedAt: string | null;
  createdById: string | null;
  createdAt: string;
}

/** The fields only the full listing has. */
export interface AdminOpportunityDetails {
  description: string;
  responsibilities: string[];
  /** "Who can apply": the eligibility statement. */
  audience: string[];
  pay: string | null;
  duration: string | null;
  startDate: string | null;
  applyUrl: string;
  isPrivateOrg: boolean;
  careers: { id: string; title: string }[];
}

/** What POST and PATCH /admin/opportunities return. */
export interface AdminOpportunity extends AdminOpportunityListItem, AdminOpportunityDetails {
  updatedAt: string;
}

export interface AdminOpportunityPage {
  items: AdminOpportunityListItem[];
  total: number;
  page: number;
  limit: number;
}

/** The body of POST /admin/opportunities. */
export interface CreateOpportunityInput {
  title: string;
  type: OpportunityType;
  organisation: string;
  location: string;
  description: string;
  applyUrl: string;
  isPrivateOrg?: boolean;
  responsibilities?: string[];
  audience?: string[];
  pay?: string | null;
  duration?: string | null;
  startDate?: string | null;
  /** Send this or `deadlineUnknown: true`, never both. */
  deadline?: string | null;
  deadlineUnknown?: boolean;
  careerIds?: string[];
}

/** The body of PATCH /admin/opportunities/{id}: fields left out are left alone. */
export type UpdateOpportunityInput = Partial<CreateOpportunityInput>;

/** The body of PATCH /admin/opportunities/{id}/status: one or both. */
export interface OpportunityStatusInput {
  verification?: OpportunityVerification;
  markChecked?: true;
}

export interface OpportunityStatusResult {
  id: string;
  verification: OpportunityVerification;
  verifiedById: string | null;
  verifiedAt: string | null;
  lastCheckedAt: string | null;
}

/**
 * A listing as the editor knows it. There is no admin read of one listing yet,
 * so how much is known depends on where it came from:
 * - "admin": the full listing, from a create or edit response.
 * - "public": a verified listing's public page, which has everything but the
 *   private-organisation setting.
 * - "list": only what the admin list returns (title, type, organisation,
 *   location and deadline), for drafts and withdrawn listings.
 */
export type OpportunityRecord =
  | { source: "admin"; listing: AdminOpportunity }
  | {
      source: "public";
      listing: AdminOpportunityListItem & Omit<AdminOpportunityDetails, "isPrivateOrg">;
    }
  | { source: "list"; listing: AdminOpportunityListItem };

export const OPPORTUNITY_TYPES = [
  "INTERNSHIP",
  "JOB",
  "FELLOWSHIP",
  "HACKATHON",
  "SCHOLARSHIP",
  "PROGRAMME",
] as const satisfies readonly OpportunityType[];

export const OPPORTUNITY_TYPE_LABEL: Record<OpportunityType, string> = {
  INTERNSHIP: "Internship",
  JOB: "Job",
  FELLOWSHIP: "Fellowship",
  HACKATHON: "Hackathon",
  SCHOLARSHIP: "Scholarship",
  PROGRAMME: "Graduate programme",
};

export const VERIFICATIONS = ["DRAFT", "VERIFIED", "WITHDRAWN"] as const satisfies readonly OpportunityVerification[];

export const VERIFICATION_LABEL: Record<OpportunityVerification, string> = {
  DRAFT: "Draft",
  VERIFIED: "Verified",
  WITHDRAWN: "Withdrawn",
};

export const VERIFICATION_TONE = {
  DRAFT: "neutral",
  VERIFIED: "success",
  WITHDRAWN: "danger",
} as const satisfies Record<OpportunityVerification, string>;

export const OPPORTUNITY_STATUSES = [
  "OPEN",
  "CLOSING_SOON",
  "CLOSED",
  "ROLLING",
] as const satisfies readonly OpportunityStatus[];

export const OPPORTUNITY_STATUS_LABEL: Record<OpportunityStatus, string> = {
  OPEN: "Open",
  CLOSING_SOON: "Closing soon",
  CLOSED: "Closed",
  ROLLING: "Rolling",
};

export const OPPORTUNITY_STATUS_TONE = {
  OPEN: "success",
  CLOSING_SOON: "warning",
  CLOSED: "neutral",
  ROLLING: "info",
} as const satisfies Record<OpportunityStatus, string>;

export const typeLabel = (type: string) =>
  OPPORTUNITY_TYPE_LABEL[type as OpportunityType] ?? type;
export const verificationLabel = (v: string) =>
  VERIFICATION_LABEL[v as OpportunityVerification] ?? v;
export const opportunityStatusLabel = (s: string) =>
  OPPORTUNITY_STATUS_LABEL[s as OpportunityStatus] ?? s;
