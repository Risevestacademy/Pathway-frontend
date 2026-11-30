import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../../lib/api/notifications.api";
import { queryKeys } from "../../../lib/queryKeys";
import { selectIsAuthenticated, useAuthStore } from "../../../lib/stores/authStore";
import type { AppNotification } from "../notifications.types";
import { toAppNotification } from "../notifications.utils";

// The inbox changes when the backend acts (a reply to feedback, say), so check now and then.
const STALE_MS = 30 * 1000;
const POLL_MS = 60 * 1000;

function useSignedInUserId(): string | null {
  return useAuthStore((state) => (selectIsAuthenticated(state) ? (state.user?.id ?? null) : null));
}

/** The unread count for the bell, checked every minute while the app is open. */
export function useUnreadNotificationCount() {
  const userId = useSignedInUserId();
  return useQuery({
    queryKey: queryKeys.notifications.unreadCount(userId ?? ""),
    queryFn: fetchUnreadNotificationCount,
    enabled: userId !== null,
    staleTime: STALE_MS,
    refetchInterval: POLL_MS,
  });
}

/** The inbox, newest first, a page at a time. */
export function useNotificationList(pageSize?: number) {
  const userId = useSignedInUserId();
  const query = useInfiniteQuery({
    queryKey: [...queryKeys.notifications.list(userId ?? "", "all"), pageSize ?? "default"],
    queryFn: ({ pageParam }) => fetchNotifications({ cursor: pageParam, limit: pageSize }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled: userId !== null,
    staleTime: STALE_MS,
  });

  const notifications: AppNotification[] =
    query.data?.pages.flatMap((page) => page.items.map(toAppNotification)) ?? [];

  return { query, notifications };
}

/** Marking read changes both the list and the count, so both are refreshed. */
function useRefreshInbox() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
}

export function useMarkNotificationRead() {
  const refresh = useRefreshInbox();
  return useMutation({ mutationFn: markNotificationRead, onSettled: refresh });
}

export function useMarkAllNotificationsRead() {
  const refresh = useRefreshInbox();
  return useMutation({ mutationFn: markAllNotificationsRead, onSettled: refresh });
}
