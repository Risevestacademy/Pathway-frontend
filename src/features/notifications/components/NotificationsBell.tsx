import { NotificationsButton } from "../../../components/NotificationsButton";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationList,
  useUnreadNotificationCount,
} from "../hooks/useNotifications";

// The panel shows the latest few; "See all notifications" has the rest.
const PANEL_SIZE = 10;

/** The top nav's bell, connected to the signed-in user's inbox. */
export function NotificationsBell() {
  const unread = useUnreadNotificationCount();
  const { query, notifications } = useNotificationList(PANEL_SIZE);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  return (
    <NotificationsButton
      notifications={notifications}
      unreadCount={unread.data}
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      onRetry={() => void query.refetch()}
      onMarkRead={(id) => markRead.mutate(id)}
      onMarkAllRead={() => markAllRead.mutate()}
    />
  );
}
