import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationList,
  useUnreadNotificationCount,
} from "../hooks/useNotifications";
import { NotificationsPage } from "./NotificationsPage";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

/** The notifications page, connected to the signed-in user's inbox. */
export function InboxPage() {
  usePageTitle("Notifications");
  const unread = useUnreadNotificationCount();
  const { query, notifications } = useNotificationList();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  return (
    <NotificationsPage
      notifications={notifications}
      unreadCount={unread.data}
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      onRetry={() => void query.refetch()}
      hasMore={query.hasNextPage}
      onLoadMore={() => void query.fetchNextPage()}
      loadingMore={query.isFetchingNextPage}
      onMarkRead={(id) => markRead.mutate(id)}
      onMarkAllRead={() => markAllRead.mutate()}
    />
  );
}
