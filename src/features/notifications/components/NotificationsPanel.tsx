import type { AppNotification } from "../notifications.types";
import { countUnread } from "../notifications.utils";
import { NotificationRow } from "./NotificationRow";
import { useFocusFallback } from "@/lib/a11y/useFocusFallback";

/** Goes once everything is read; focus then moves to the panel's heading. */
function MarkAllReadButton({ onClick }: { onClick: () => void }) {
  const ref = useFocusFallback<HTMLButtonElement>((node) => node.parentElement?.querySelector("h2"));
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className="focus-ring rounded text-base text-brand-600 underline underline-offset-2"
    >
      Mark all read
    </button>
  );
}

/** The list that drops down from the bell: newest first as given, unread ones tinted. */
export function NotificationsPanel({
  notifications,
  onMarkAllRead,
  onMarkRead,
  status = "ready",
  onRetry,
  onOpenLink,
  now = new Date(),
}: {
  notifications: AppNotification[];
  /** Left out when nothing can mark them read, which hides the button. */
  onMarkAllRead?: () => void;
  /** Left out when nothing can mark one read, which hides each row's button. */
  onMarkRead?: (id: string) => void;
  status?: "loading" | "error" | "ready";
  onRetry?: () => void;
  /** Called when a row's link is followed. */
  onOpenLink?: () => void;
  now?: Date;
}) {
  const hasUnread = countUnread(notifications) > 0;

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-4 px-6 py-5">
        <h2 className="text-xl font-medium text-ink">Notifications</h2>
        {onMarkAllRead && hasUnread && <MarkAllReadButton onClick={onMarkAllRead} />}
      </div>

      {status === "loading" ? (
        <p role="status" className="border-t border-line px-6 py-10 text-center text-sm text-ink-muted">
          Loading your notifications…
        </p>
      ) : status === "error" ? (
        <div role="alert" className="flex flex-col items-center gap-2 border-t border-line px-6 py-10 text-center">
          <p className="text-base font-medium text-ink">We couldn’t load your notifications</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="focus-ring rounded text-base text-brand-600 underline underline-offset-2"
            >
              Try again
            </button>
          )}
        </div>
      ) : notifications.length > 0 ? (
        <ul aria-label="Notifications" className="max-h-[28rem] overflow-y-auto">
          {notifications.map((notification) => (
            <NotificationRow
              key={notification.id}
              notification={notification}
              now={now}
              onMarkRead={onMarkRead}
              onOpenLink={onOpenLink}
            />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-1 border-t border-line px-6 py-10 text-center">
          <p className="text-base font-medium text-ink">You are all caught up</p>
          <p className="text-sm text-ink-muted">New notifications will show up here.</p>
        </div>
      )}
    </div>
  );
}
