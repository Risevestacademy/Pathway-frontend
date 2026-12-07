import { isAxiosError } from "axios";
import { api } from "./axios";
import type {
  AdminOpportunity,
  AdminOpportunityListItem,
  AdminOpportunityPage,
  CreateOpportunityInput,
  OpportunityStatus,
  OpportunityStatusInput,
  OpportunityStatusResult,
  OpportunityType,
  OpportunityVerification,
  UpdateOpportunityInput,
} from "../../features/admin/adminOpportunities.types";
import { verificationLabel } from "../../features/admin/adminOpportunities.types";

/** Some endpoints wrap their payload in { data }. */
function unwrap<T>(body: unknown): T {
  if (body && typeof body === "object" && "data" in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

/** What went wrong with a listing request, in plain words, with the server's code. */
export class AdminOpportunityError extends Error {
  /** e.g. OPPORTUNITY_INCOMPLETE or CREATOR_CANNOT_VERIFY. */
  readonly code?: string;
  readonly status?: number;
  /** Each thing to fix, e.g. what a listing still needs before it can be verified. */
  readonly problems: string[];

  constructor(message: string, { code, status, problems = [] }: { code?: string; status?: number; problems?: string[] } = {}) {
    super(message);
    this.name = "AdminOpportunityError";
    this.code = code;
    this.status = status;
    this.problems = problems;
  }
}

/** Plain words for each completeness problem; the server's message otherwise. */
const PROBLEM_TEXT: Record<string, string> = {
  MISSING_ORGANISATION: "The organisation",
  MISSING_APPLY_URL: "An apply link",
  MISSING_LOCATION: "A location",
  MISSING_DESCRIPTION: "A description",
  MISSING_CAREER_LINK: "At least one linked career",
  MISSING_AUDIENCE: "At least one “Who can apply” line",
  DEADLINE_REQUIRED: "A deadline, or “No deadline (rolling)” ticked",
  DEADLINE_AND_UNKNOWN: "A deadline or “No deadline (rolling)”, not both",
};

/** How the form labels each body field, for the server's validation messages. */
const FIELD_LABEL: Record<string, string> = {
  title: "Title",
  type: "Type",
  organisation: "Organisation",
  isPrivateOrg: "Private organisation",
  location: "Location",
  description: "Description",
  responsibilities: "Responsibilities",
  audience: "Who can apply",
  pay: "Pay",
  duration: "Duration",
  startDate: "Start date",
  applyUrl: "Apply link",
  deadline: "Deadline",
  deadlineUnknown: "No deadline (rolling)",
  careerIds: "Linked careers",
};

interface ErrorBody {
  code?: unknown;
  details?: { problems?: unknown; from?: unknown; to?: unknown; careerIds?: unknown };
  fields?: unknown;
}

function readProblems(body: ErrorBody | undefined): string[] {
  const problems = body?.details?.problems;
  if (!Array.isArray(problems)) return [];
  return problems
    .map((p: { code?: unknown; message?: unknown }) =>
      (typeof p?.code === "string" && PROBLEM_TEXT[p.code]) ||
      (typeof p?.message === "string" ? p.message : ""),
    )
    .filter(Boolean);
}

/** VALIDATION_ERROR answers { fields: { "audience.0": "must be shorter than..." } }. */
function readFieldProblems(body: ErrorBody | undefined): string[] {
  const fields = body?.fields;
  if (!fields || typeof fields !== "object") return [];
  return Object.entries(fields as Record<string, unknown>).map(([path, message]) => {
    const label = FIELD_LABEL[path.split(".")[0]] ?? path;
    const text = Array.isArray(message) ? message.join(", ") : String(message);
    return `${label}: ${text}`;
  });
}

type Action = "load" | "create" | "save" | "status";

const FALLBACK: Record<Action, string> = {
  load: "We couldn’t load the listings. Please try again.",
  create: "We couldn’t create this listing. Please try again.",
  save: "We couldn’t save this listing. Please try again.",
  status: "We couldn’t update this listing. Please try again.",
};

export function toAdminOpportunityError(error: unknown, action: Action): AdminOpportunityError {
  if (error instanceof AdminOpportunityError) return error;
  if (!isAxiosError(error)) return new AdminOpportunityError(FALLBACK[action]);
  if (!error.response) {
    return new AdminOpportunityError(
      "We couldn’t reach the server. Check your connection and try again.",
    );
  }

  const { status } = error.response;
  const body = error.response.data as ErrorBody | undefined;
  const code = typeof body?.code === "string" ? body.code : undefined;
  const make = (message: string, problems: string[] = []) =>
    new AdminOpportunityError(message, { code, status, problems });

  switch (code) {
    case "OPPORTUNITY_INCOMPLETE":
      return make(
        action === "status"
          ? "This listing can’t be verified yet. It still needs:"
          : "This listing is verified, so it has to stay complete. It would be missing:",
        readProblems(body),
      );
    case "CREATOR_CANNOT_VERIFY":
      return make(
        "You added this listing, so another reviewer has to verify it. Only admins can verify their own listings.",
      );
    case "DEADLINE_AND_UNKNOWN":
      return make("Choose a deadline or “No deadline (rolling)”, not both.");
    case "CAREER_NOT_FOUND":
      return make("One or more of the linked careers no longer exist. Remove them and try again.");
    case "INVALID_VERIFICATION_TRANSITION": {
      const from = typeof body?.details?.from === "string" ? body.details.from : undefined;
      return make(
        from
          ? `This listing is now ${verificationLabel(from).toLowerCase()}, so that can’t be done. Refresh the list and try again.`
          : "This listing has changed, so that can’t be done. Refresh the list and try again.",
      );
    }
    case "OPPORTUNITY_CHANGED":
      return make("Someone else changed this listing just now. Refresh the list and try again.");
    case "EMPTY_STATUS_UPDATE":
      return make("There was nothing to change. Please try again.");
  }

  switch (status) {
    case 400:
      return make("Some details aren’t valid. Check them and try again.", readFieldProblems(body));
    case 401:
      return make("Your session has expired. Sign in again to continue.");
    case 403:
      return make(
        action === "status"
          ? "Only reviewers, publishers and admins can verify, withdraw or check listings."
          : "Only editors and above can manage opportunities.",
      );
    case 404:
      return make("This listing no longer exists. Refresh the list.");
    default:
      return make(FALLBACK[action]);
  }
}

export interface FetchAdminOpportunitiesParams {
  verification?: OpportunityVerification;
  type?: OpportunityType;
  status?: OpportunityStatus;
  /** Only listings last checked longer ago than this; never-checked ones count. */
  lastCheckedOlderThanDays?: number;
  page?: number;
  limit?: number;
}

/**
 * GET /admin/opportunities. Editors and above. Listings in any verification
 * state, newest first.
 */
export async function fetchAdminOpportunities(
  params: FetchAdminOpportunitiesParams = {},
): Promise<AdminOpportunityPage> {
  try {
    const { data } = await api.get<unknown>("/admin/opportunities", { params });
    const body = unwrap<Partial<AdminOpportunityPage> | null>(data);
    const items = Array.isArray(body?.items) ? body.items : [];
    return {
      items,
      total: typeof body?.total === "number" ? body.total : items.length,
      page: typeof body?.page === "number" ? body.page : (params.page ?? 1),
      limit: typeof body?.limit === "number" ? body.limit : (params.limit ?? items.length),
    };
  } catch (error) {
    throw toAdminOpportunityError(error, "load");
  }
}

const FIND_PAGE_SIZE = 100;
/** Safety stop in case the server keeps answering with pages. */
const MAX_PAGES = 50;

/**
 * One listing's list row, found by walking GET /admin/opportunities. There is
 * no admin read of a single listing yet. Undefined when it isn't there.
 */
export async function findAdminOpportunity(
  id: string,
): Promise<AdminOpportunityListItem | undefined> {
  const seen = new Set<string>();
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const current = await fetchAdminOpportunities({ page, limit: FIND_PAGE_SIZE });
    const found = current.items.find((item) => item.id === id);
    if (found) return found;

    const before = seen.size;
    for (const item of current.items) seen.add(item.id);
    // An empty page, a repeated page or reaching `total` all mean it isn't there.
    if (current.items.length === 0 || seen.size === before || seen.size >= current.total) break;
  }
  return undefined;
}

/** POST /admin/opportunities. Editors and above. Creates a draft; the caller is its creator. */
export async function createAdminOpportunity(
  input: CreateOpportunityInput,
): Promise<AdminOpportunity> {
  try {
    const { data } = await api.post<unknown>("/admin/opportunities", input);
    return unwrap<AdminOpportunity>(data);
  } catch (error) {
    throw toAdminOpportunityError(error, "create");
  }
}

/**
 * PATCH /admin/opportunities/{id}. Editors and above. Only the fields sent
 * change; `careerIds` replaces the whole set. A verified listing must stay
 * complete (OPPORTUNITY_INCOMPLETE).
 */
export async function updateAdminOpportunity(
  id: string,
  input: UpdateOpportunityInput,
): Promise<AdminOpportunity> {
  try {
    const { data } = await api.patch<unknown>(
      `/admin/opportunities/${encodeURIComponent(id)}`,
      input,
    );
    return unwrap<AdminOpportunity>(data);
  } catch (error) {
    throw toAdminOpportunityError(error, "save");
  }
}

/**
 * PATCH /admin/opportunities/{id}/status. Reviewers and above. Verifies
 * (from DRAFT, or WITHDRAWN to reinstate), withdraws (from VERIFIED), and/or
 * records that the listing was checked now. The creator can't verify their own
 * listing unless they are an admin.
 */
export async function updateAdminOpportunityStatus(
  id: string,
  input: OpportunityStatusInput,
): Promise<OpportunityStatusResult> {
  try {
    const { data } = await api.patch<unknown>(
      `/admin/opportunities/${encodeURIComponent(id)}/status`,
      input,
    );
    return unwrap<OpportunityStatusResult>(data);
  } catch (error) {
    throw toAdminOpportunityError(error, "status");
  }
}
