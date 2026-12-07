import clsx from "clsx";
import { Link } from "@tanstack/react-router";
import { NOTIFICATION_ICONS } from "../notificationIcons";
import type { AppNotification } from "../notifications.types";
import { formatRelativeTime } from "../notifications.utils";
import { useFocusFallback } from "@/lib/a11y/useFocusFallback";

/** Goes once the notification is read; focus then stays on its row. */
function MarkReadButton({ title, onClick }: { title: string; onClick: () => void }) {
  const ref = useFocusFallback<HTMLButtonElement>((node) => node.closest("li"));
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className="focus-ring mt-1 w-fit rounded text-sm text-brand-600 underline underline-offset-2"
    >
      Mark as read<span className="sr-only">: {title}</span>
    </button>
  );
}

/** One notification: icon, title, text and how long ago it came. Unread ones are tinted and dotted. */
export function NotificationRow({
  notification,
  now,
  onMarkRead,
  onOpenLink,
}: {
  notification: AppNotification;
  now?: Date;
  /** Offered on unread rows when given. */
  onMarkRead?: (id: string) => void;
  /** Called when the row's link is followed, e.g. so the bell's panel can close. */
  onOpenLink?: () => void;
}) {
  const icon = NOTIFICATION_ICONS[notification.kind];

  return (
    <li
      className={clsx(
        "relative flex gap-4 border-t border-line px-6 py-4",
        !notification.read && "bg-brand-50",
      )}
    >
      <span
        aria-hidden
        className={clsx("grid size-12 shrink-0 place-items-center rounded-xl", icon.tint)}
      >
        <img src={icon.src} alt="" draggable={false} className="size-6" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1 pr-4">
        <p className="text-base font-medium text-ink">{notification.title}</p>
        <p className="text-sm text-ink-muted">{notification.body}</p>
        <p className="text-xs text-ink-subtle">{formatRelativeTime(notification.createdAt, now)}</p>
        {notification.careerId && (
          <Link
            to="/my-pathway/$careerId/overview"
            params={{ careerId: notification.careerId }}
            onClick={() => {
              if (!notification.read) onMarkRead?.(notification.id);
              onOpenLink?.();
            }}
            className="focus-ring mt-1 w-fit rounded py-0.5 text-sm font-medium text-brand-700 underline underline-offset-2"
          >
            View roadmap<span className="sr-only">: {notification.title}</span>
          </Link>
        )}
        {onMarkRead && !notification.read && (
          <MarkReadButton title={notification.title} onClick={() => onMarkRead(notification.id)} />
        )}
      </div>
      {!notification.read && (
        <>
          <span aria-hidden className="absolute top-5 right-6 size-2.5 rounded-full bg-brand-500" />
          <span className="sr-only">Unread</span>
        </>
      )}
    </li>
  );
}
