export function getDaysLeft(deadline: string): number {
  const today = new Date();
  const deadlineDate = new Date(deadline);
  const diff = deadlineDate.getTime() - today.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 3600 * 24)));
}

/**
 * "Nov 20, 2026", or null when there's no date or it can't be read, so a missing
 * date never shows as "Invalid Date" or 1 Jan 1970.
 */
export function formatDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const dateObj = new Date(dateStr);
  if (Number.isNaN(dateObj.getTime())) return null;

  return dateObj.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

/**
 * The deadline, or an explicit "not announced" (PRD FR-12). The directory only lists a
 * listing with no deadline when the backend marks its deadline unknown, so a missing
 * deadline always means not announced.
 */
export function deadlineLabel(deadline: string | null | undefined, closed = false): string {
  const date = formatDate(deadline);
  if (!date) return "Deadline not announced";
  return closed ? `Applications closed ${date}` : `Applications close ${date}`;
}
