import type {
  CareerAccess,
  ReportItem,
  Role,
  TeamMember,
} from "./admin.workflow.types";

export const isOpenReport = (r: ReportItem) => r.status === "new" || r.status === "in-progress";

export const hasRole = (m: Pick<TeamMember, "roles">, ...roles: Role[]) =>
  roles.some((r) => m.roles.includes(r));

export function careerAccessLabel(access: CareerAccess): string {
  if (access === "all") return "All careers";
  return `${access.length} career${access.length === 1 ? "" : "s"}`;
}

/** Whether removing or demoting this person would leave the team without an admin. */
export function isLastAdmin(members: TeamMember[], id: string): boolean {
  const admins = members.filter((m) => m.roles.includes("admin"));
  return admins.length === 1 && admins[0].id === id;
}
