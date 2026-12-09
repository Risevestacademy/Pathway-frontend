import { isAxiosError } from "axios";
import { api } from "./axios";
import { toAdminCareerView } from "../../features/admin/adminCareers.mapping";
import type {
  AdminApiStatus,
  AdminCareerDetailResponse,
  AdminCareerListItem,
  AdminCareerPage,
  AdminCareerView,
  CareerHistoryPage,
  CreateCareerInput,
} from "../../features/admin/adminCareers.types";
import type { EditSession } from "../../features/admin/adminSessions.types";

function getDeleteError(error: unknown): Error {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  switch (status) {
    case 400:
    case 404:
      return new Error("This career no longer exists.");
    case 403:
      return new Error("Only admins can delete careers.");
    case 409:
      return new Error(
        "Only a draft that was never published and hasn’t been saved by anyone can be deleted.",
      );
    default:
      return new Error(
        isAxiosError(error) && !error.response
          ? "We couldn’t reach the server. Check your connection and try again."
          : "We couldn’t delete this career. Please try again.",
      );
  }
}

/**
 * DELETE /admin/careers/{id}. Admins only. Deletes a draft career that was
 * never published and that no user has saved, along with its pathway, skills,
 * outlook and revisions. Anything else is a 409.
 */
export async function deleteAdminCareer(id: string): Promise<void> {
  try {
    await api.delete(`/admin/careers/${id}`);
  } catch (error) {
    throw getDeleteError(error);
  }
}

/** An error from creating a career, with the server's code so a form can point at the field. */
export class CreateCareerError extends Error {
  /** e.g. FIELD_NOT_FOUND, CAREER_TITLE_TAKEN or CAREER_SLUG_TAKEN. */
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "CreateCareerError";
    this.code = code;
  }
}

function getCreateCareerError(error: unknown): CreateCareerError {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  const body = (isAxiosError(error) ? error.response?.data : undefined) as
    | { code?: unknown }
    | undefined;
  const code = typeof body?.code === "string" ? body.code : undefined;

  switch (status) {
    case 400:
      return new CreateCareerError(
        code === "FIELD_NOT_FOUND"
          ? "That field no longer exists. Pick another one."
          : "Check the career details and try again.",
        code,
      );
    case 401:
      return new CreateCareerError("Your session has expired. Sign in again to continue.", code);
    case 403:
      return new CreateCareerError("Only editors and above can create careers.", code);
    case 409:
      // Only the documented codes get a specific message; anything else is generic.
      if (code === "CAREER_TITLE_TAKEN") {
        return new CreateCareerError("Another career already has this title.", code);
      }
      if (code === "CAREER_SLUG_TAKEN") {
        return new CreateCareerError("Another career already uses this slug.", code);
      }
      return new CreateCareerError("We couldn’t create this career. Please try again.", code);
    default:
      return new CreateCareerError(
        isAxiosError(error) && !error.response
          ? "We couldn’t reach the server. Check your connection and try again."
          : "We couldn’t create this career. Please try again.",
        code,
      );
  }
}

/**
 * POST /admin/sessions with no context. Editors and above. Creates the career as
 * a draft inside a new edit session, whose contextId is the new career's id. The
 * title and the slug must each be unique, ignoring case (409).
 */
export async function createCareerSession(input: CreateCareerInput): Promise<EditSession> {
  try {
    const { data } = await api.post<EditSession | { data: EditSession }>("/admin/sessions", {
      contextType: "CAREER",
      contextId: null,
      initialSnapshot: {
        schemaVersion: 1,
        career: {
          ...input,
          exampleActivities: [],
          typicalEducationNote: null,
          certificationsNote: null,
        },
        skills: [],
      },
    });
    return "data" in data ? data.data : data;
  } catch (error) {
    throw getCreateCareerError(error);
  }
}

/**
 * PATCH /admin/careers/{id}/retire. Publishers and above. Hides a published
 * career from new selection; people who saved it keep their progress.
 */
export async function retireAdminCareer(id: string): Promise<void> {
  try {
    await api.patch(`/admin/careers/${encodeURIComponent(id)}/retire`);
  } catch (error) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    const messages: Record<number, string> = {
      403: "Only publishers and admins can retire careers.",
      404: "This career no longer exists.",
      409: "Only a published career can be retired.",
    };
    throw new Error(
      (status && messages[status]) || "We couldn’t retire this career. Please try again.",
      { cause: error },
    );
  }
}

export interface FetchAdminCareersParams {
  status?: AdminApiStatus;
  /** Matches the title or slug, ignoring case. */
  search?: string;
  page?: number;
  limit?: number;
}

/**
 * GET /admin/careers. Editors and above. Careers in any status, including the
 * drafts and retired ones the public catalogue never returns, most recently
 * updated first.
 */
export async function fetchAdminCareers(
  params: FetchAdminCareersParams = {},
): Promise<AdminCareerPage> {
  const { data } = await api.get<AdminCareerPage | { data: AdminCareerPage }>("/admin/careers", {
    params,
  });
  const body = "data" in data ? data.data : data;
  const items = Array.isArray(body?.items) ? body.items : [];
  return {
    items,
    total: typeof body?.total === "number" ? body.total : items.length,
    page: typeof body?.page === "number" ? body.page : (params.page ?? 1),
    limit: typeof body?.limit === "number" ? body.limit : (params.limit ?? items.length),
  };
}

const ALL_PAGE_SIZE = 100;
/** Safety stop in case the server keeps answering with pages. */
const MAX_PAGES = 100;

/** Every career, following pages until `total` are collected. */
export async function fetchAllAdminCareers(): Promise<AdminCareerListItem[]> {
  const all = new Map<string, AdminCareerListItem>();

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const current = await fetchAdminCareers({ page, limit: ALL_PAGE_SIZE });

    const before = all.size;
    for (const career of current.items) all.set(career.id, career);
    // An empty page, a repeated page or reaching `total` all mean we are done.
    if (current.items.length === 0 || all.size === before || all.size >= current.total) break;
  }

  return [...all.values()];
}

/**
 * GET /admin/careers/{id}. Editors and above. The career with its skills,
 * outlook and pathway steps, whatever its status.
 */
export async function fetchAdminCareer(id: string): Promise<AdminCareerView> {
  const { data } = await api.get<AdminCareerDetailResponse | { data: AdminCareerDetailResponse }>(
    `/admin/careers/${encodeURIComponent(id)}`,
  );
  return toAdminCareerView("data" in data ? data.data : data);
}

/**
 * GET /admin/careers/{careerId}/history. Reviewers and above. One row per
 * published version, newest first, paginated with an opaque cursor.
 */
export async function fetchCareerHistory(
  careerId: string,
  params: { limit?: number; cursor?: string } = {},
): Promise<CareerHistoryPage> {
  try {
    const { data } = await api.get<CareerHistoryPage | { data: CareerHistoryPage }>(
      `/admin/careers/${encodeURIComponent(careerId)}/history`,
      { params },
    );
    const body = "data" in data ? data.data : data;
    return {
      versions: Array.isArray(body?.versions) ? body.versions : [],
      nextCursor: body?.nextCursor || null,
    };
  } catch (error) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    const messages: Record<number, string> = {
      401: "Your session has expired. Sign in again to continue.",
      403: "Only reviewers and above can see a career’s history.",
      404: "This career no longer exists.",
    };
    throw new Error(
      (status && messages[status]) ||
        (isAxiosError(error) && !error.response
          ? "We couldn’t reach the server. Check your connection and try again."
          : "We couldn’t load this career’s history. Please try again."),
      { cause: error },
    );
  }
}
