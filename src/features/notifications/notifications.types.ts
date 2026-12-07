/**
 * The kinds of notification the design shows, each with its own icon. The backend's types map
 * onto these in `toAppNotification`.
 */
export type NotificationKind =
  | "OPENING"
  | "ROADMAP_UPDATED"
  | "STREAK"
  | "FEEDBACK_REPLY"
  | "LINK_WITHDRAWN"
  | "INACTIVITY";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  /** ISO timestamp of when it was sent. */
  createdAt: string;
  read: boolean;
  /** For a roadmap update: the career whose My Pathway it opens. */
  careerId?: string | null;
}

export interface NotificationGroup {
  label: "Today" | "Earlier";
  items: AppNotification[];
}
