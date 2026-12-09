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

interface ErrorBody {
  code?: unknown;
  details?: { sessionIds?: unknown };
}

/** Plain words for a refused role change or removal. */
function explainChange(error: unknown, action: "change" | "remove"): Error {
  if (!isAxiosError(error)) return new Error(FALLBACK[action]);
  if (!error.response) {
    return new Error("We couldn’t reach the server. Check your connection and try again.");
  }
  const { status } = error.response;
  const body = error.response.data as ErrorBody | undefined;

  switch (body?.code) {
    case "LAST_ADMIN":
      return new Error("They’re the only admin. Make someone else an admin first.");
    case "CANNOT_CHANGE_OWN_ROLE":
      return new Error("You can’t change your own role or remove yourself.");
    case "MEMBER_NOT_FOUND":
      return new Error("They’re no longer on the team. Go back to the team list.");
    case "MEMBER_HAS_OPEN_SESSIONS": {
      const count = Array.isArray(body.details?.sessionIds) ? body.details.sessionIds.length : 0;
      const drafts = count === 1 ? "1 draft" : count > 1 ? `${count} drafts` : "unfinished drafts";
      return new Error(
        `They have ${drafts} still open or waiting for review. Ask them to finish or discard ${count === 1 ? "it" : "them"} first.`,
      );
    }
  }
  if (status === 401) return new Error("Your session has expired. Sign in again to continue.");
  if (status === 403) return new Error("Only admins can manage the team.");
  if (status === 404) return new Error("They’re no longer on the team. Go back to the team list.");
  return new Error(FALLBACK[action]);
}

const FALLBACK = {
  change: "We couldn’t change their role. Please try again.",
  remove: "We couldn’t remove them. Please try again.",
};

/** PATCH /admin/teams/members/{userId}. Admins only. Takes effect on their next request. */
export async function updateTeamMemberRole(
  userId: string,
  role: TeamMemberDto["role"],
): Promise<void> {
  try {
    await api.patch(`/admin/teams/members/${encodeURIComponent(userId)}`, { role });
  } catch (error) {
    throw explainChange(error, "change");
  }
}

/** DELETE /admin/teams/members/{userId}. Admins only. They keep their account, as a learner. */
export async function removeTeamMember(userId: string): Promise<void> {
  try {
    await api.delete(`/admin/teams/members/${encodeURIComponent(userId)}`);
  } catch (error) {
    throw explainChange(error, "remove");
  }
}
