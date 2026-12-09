import type { Role, TeamMember } from "./admin.workflow";
import { nameFromEmail } from "./adminInvites.types";

/** A staff member as GET /admin/teams/members returns them. */
export interface TeamMemberDto {
  id: string;
  email: string;
  /** The profile's first and last name, or null when it has none. */
  name: string | null;
  role: "EDITOR" | "REVIEWER" | "PUBLISHER" | "ADMIN";
}

export interface TeamMemberPage {
  items: TeamMemberDto[];
  /** Null on the last page. */
  nextCursor: string | null;
}

const ROLE: Record<TeamMemberDto["role"], Role> = {
  EDITOR: "editor",
  REVIEWER: "reviewer",
  PUBLISHER: "publisher",
  ADMIN: "admin",
};

/** The server's role for each role the app shows. */
export const ROLE_TO_STAFF: Record<Role, TeamMemberDto["role"]> = {
  editor: "EDITOR",
  reviewer: "REVIEWER",
  publisher: "PUBLISHER",
  admin: "ADMIN",
};

/**
 * A staff member for the Team screens. The server sends one role and no
 * last-active time, so those are all it has to show.
 */
export function toTeamMember(dto: TeamMemberDto): TeamMember {
  return {
    id: dto.id,
    name: dto.name?.trim() || nameFromEmail(dto.email) || dto.email,
    email: dto.email,
    roles: [ROLE[dto.role]],
    careerAccess: "all",
    lastActive: null,
    serverManaged: true,
  };
}
