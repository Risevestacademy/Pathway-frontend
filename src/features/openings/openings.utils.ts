import type { OpportunityStatus, OpportunityType } from "@/features/opportunities/opportunities.type";
import { deadlineLabel, getDaysLeft } from "@/features/opportunities/opportunities.util";

/** Chip order: the three the design names first, then the rest the API has. */
export const OPENING_TYPES = [
  "INTERNSHIP",
  "PROGRAMME",
  "SCHOLARSHIP",
  "JOB",
  "FELLOWSHIP",
  "HACKATHON",
] as const satisfies readonly OpportunityType[];

const TYPE_LABELS: Record<OpportunityType, { one: string; many: string }> = {
  INTERNSHIP: { one: "Internship", many: "Internships" },
  PROGRAMME: { one: "Graduate programme", many: "Graduate programmes" },
  SCHOLARSHIP: { one: "Scholarship", many: "Scholarships" },
  JOB: { one: "Job", many: "Jobs" },
  FELLOWSHIP: { one: "Fellowship", many: "Fellowships" },
  HACKATHON: { one: "Hackathon", many: "Hackathons" },
};

export const typeLabel = (type: OpportunityType) => TYPE_LABELS[type]?.one ?? type;
export const typePlural = (type: OpportunityType) => TYPE_LABELS[type]?.many ?? type;

export type StatusTone = "open" | "closing" | "closed";

function closesIn(days: number) {
  if (days <= 0) return "today";
  return `in ${days} ${days === 1 ? "day" : "days"}`;
}

/**
 * The card and page status pill. The backend marks a listing CLOSING_SOON when its deadline is
 * within 7 days; a rolling listing (no deadline) shows as open.
 */
export function statusPill(status: OpportunityStatus, deadline: string | null): { tone: StatusTone; label: string } {
  if (status === "CLOSED") return { tone: "closed", label: "Closed" };
  if (status === "CLOSING_SOON" && deadline) {
    return { tone: "closing", label: `Closes ${closesIn(getDaysLeft(deadline))}` };
  }
  return { tone: "open", label: "Open" };
}

/** Under the Apply button: how long is left when it's soon, otherwise the date (PRD FR-12). */
export function applyNote(status: OpportunityStatus, deadline: string | null): string {
  if (status === "CLOSING_SOON" && deadline) return `Applications close ${closesIn(getDaysLeft(deadline))}`;
  return deadlineLabel(deadline);
}

/** "Org · Place · …", skipping what the listing leaves out. */
export const metaLine = (parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");
