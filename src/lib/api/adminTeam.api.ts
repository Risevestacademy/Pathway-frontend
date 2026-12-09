import { isAxiosError } from "axios";
import { api } from "./axios";
import type { TeamMemberDto, TeamMemberPage } from "../../features/admin/adminTeam.types";

function explain(error: unknown): Error {
  if (isAxiosError(error)) {
    if (!error.response) {
      return new Error("We couldn’t reach the server. Check your connection and try again.");
    }
    if (error.response.status === 401) {
      return new Error("Your session has expired. Sign in again to continue.");
    }
    if (error.response.status === 403) return new Error("Only admins can see the team.");
  }
  return new Error("We couldn’t load the team. Please try again.");
}

const PAGE_SIZE = 100;
/** Safety stop in case the server keeps answering with pages. */
const MAX_PAGES = 100;

/** GET /admin/teams/members. Admins only. One page, newest account first. */
export async function fetchTeamMembers(
  params: { limit?: number; cursor?: string } = {},
): Promise<TeamMemberPage> {
  try {
    const { data } = await api.get<unknown>("/admin/teams/members", { params });
    const body = (
      data && typeof data === "object" && "data" in data ? (data as { data: unknown }).data : data
    ) as Partial<TeamMemberPage> | null;
    return {
      items: Array.isArray(body?.items) ? body.items : [],
      nextCursor: body?.nextCursor || null,
    };
  } catch (error) {
    throw explain(error);
  }
}

/** Every staff member, following the cursor to the last page. */
export async function fetchAllTeamMembers(): Promise<TeamMemberDto[]> {
  const all = new Map<string, TeamMemberDto>();
  const cursors = new Set<string>();
  let cursor: string | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const current = await fetchTeamMembers({ limit: PAGE_SIZE, cursor });
    for (const item of current.items) all.set(item.id, item);
    // No cursor, or one already used, means there is nothing more to read.
    if (!current.nextCursor || cursors.has(current.nextCursor)) break;
    cursors.add(current.nextCursor);
    cursor = current.nextCursor;
  }
  return [...all.values()];
}
