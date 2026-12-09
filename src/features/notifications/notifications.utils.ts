import type { NotificationItemDto } from "../../lib/api/notifications.api";
import type { AppNotification, NotificationGroup, NotificationKind } from "./notifications.types";

// By the backend's type first, then by its preference category for a type this app doesn't know yet.
const KIND_BY_TYPE: Record<string, NotificationKind> = {
  FEEDBACK_REPLIED: "FEEDBACK_REPLY",
  FEEDBACK_RESOLVED: "FEEDBACK_REPLY",
  ROADMAP_UPDATED: "ROADMAP_UPDATED",
};
const KIND_BY_CATEGORY: Record<string, NotificationKind> = {
  FEEDBACK_REPLIES: "FEEDBACK_REPLY",
  ROADMAP_UPDATES: "ROADMAP_UPDATED",
  NEW_OPENINGS: "OPENING",
};

/** A notification from GET /me/notifications, as the rows show it. */
export function toAppNotification(item: NotificationItemDto): AppNotification {
  return {
    id: item.id,
    kind: KIND_BY_TYPE[item.type] ?? KIND_BY_CATEGORY[item.category] ?? "FEEDBACK_REPLY",
    title: item.title,
    body: item.body,
    createdAt: item.createdAt,
    read: item.isRead,
    careerId: item.type === "ROADMAP_UPDATED" ? (item.metadata?.careerId ?? null) : null,
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * "40 minutes ago", "2 hours ago", then "Yesterday", then "28 Oct" (with the year when it
 * isn't this one). An unreadable timestamp gives an empty string rather than a wrong time.
 */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "";

  const elapsed = now.getTime() - then.getTime();
  if (elapsed < MINUTE) return "Just now";
  if (elapsed < HOUR) return plural(Math.floor(elapsed / MINUTE), "minute");
  if (elapsed < DAY) return plural(Math.floor(elapsed / HOUR), "hour");

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  if (startOfDay(then) === yesterday) return "Yesterday";

  const label = `${then.getDate()} ${MONTHS[then.getMonth()]}`;
  return then.getFullYear() === now.getFullYear() ? label : `${label} ${then.getFullYear()}`;
}

export function countUnread(notifications: AppNotification[]): number {
  return notifications.filter((notification) => !notification.read).length;
}

function isSameDay(a: Date, b: Date): boolean {
  return startOfDay(a) === startOfDay(b);
}

/** Today's notifications, then the rest, in the order given. A group with nothing in it is left out. */
export function groupNotifications(
  notifications: AppNotification[],
  now: Date = new Date(),
): NotificationGroup[] {
  const today = notifications.filter((n) => isSameDay(new Date(n.createdAt), now));
  const earlier = notifications.filter((n) => !today.includes(n));

  return [
    { label: "Today" as const, items: today },
    { label: "Earlier" as const, items: earlier },
  ].filter((group) => group.items.length > 0);
}
