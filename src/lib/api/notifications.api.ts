import { api } from "./axios";

/** The backend's notification types. More arrive as the backend adds producers. */
export type NotificationType = "FEEDBACK_REPLIED" | "FEEDBACK_RESOLVED" | (string & {});

/** The preference group a notification belongs to. */
export type NotificationCategory = "ROADMAP_UPDATES" | "NEW_OPENINGS" | "FEEDBACK_REPLIES" | (string & {});

export interface NotificationItemDto {
  id: string;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  body: string;
  isRead: boolean;
  readAt: string | null;
  targetType: string | null;
  targetId: string | null;
  /** Extra routing data. ROADMAP_UPDATED carries the careerId; other types have null. */
  metadata?: { careerId?: string } | null;
  createdAt: string;
}

export interface NotificationPageDto {
  /** Newest first. */
  items: NotificationItemDto[];
  /** Pass back as `cursor` for the next page; null on the last page. */
  nextCursor: string | null;
}

export type NotificationFilter = "all" | "unread";

/** GET /me/notifications: one page of the signed-in user's inbox, newest first. */
export async function fetchNotifications({
  filter = "all",
  cursor,
  limit,
}: {
  filter?: NotificationFilter;
  cursor?: string | null;
  limit?: number;
}): Promise<NotificationPageDto> {
  const { data } = await api.get<NotificationPageDto>("/me/notifications", {
    params: { filter, ...(cursor ? { cursor } : {}), ...(limit ? { limit } : {}) },
  });
  return data;
}

/** GET /me/notifications/unread-count. */
export async function fetchUnreadNotificationCount(): Promise<number> {
  const { data } = await api.get<{ count: number }>("/me/notifications/unread-count");
  return data.count;
}

/** PATCH /me/notifications/:id/read. Marking one that's already read is a no-op success. */
export async function markNotificationRead(id: string): Promise<void> {
  await api.patch(`/me/notifications/${encodeURIComponent(id)}/read`);
}

/** PATCH /me/notifications/read-all. */
export async function markAllNotificationsRead(): Promise<void> {
  await api.patch("/me/notifications/read-all");
}
