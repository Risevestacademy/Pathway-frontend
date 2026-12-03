import { Tabs } from "radix-ui";
import clsx from "clsx";
import { useId } from "react";
import { Button, LinkButton } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import feedbackIcon from "../../../assets/images/notifications/feedback.png";
import type { AppNotification } from "../notifications.types";
import { countUnread, groupNotifications } from "../notifications.utils";
import { NotificationRow } from "./NotificationRow";

const tabClass =
  "focus-ring -mb-px flex cursor-pointer items-center gap-2 border-b-2 border-transparent px-3 py-3 text-base font-medium text-ink-muted transition-colors duration-200 ease-out motion-reduce:transition-none data-[state=active]:border-brand-600 data-[state=active]:text-brand-600";

function SettingsButton({ isPrimary, className }: { isPrimary: boolean; className?: string }) {
  return (
    <LinkButton to="/settings" isPrimary={isPrimary} className={className}>
      Notification settings
    </LinkButton>
  );
}

function AllCaughtUp() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-line bg-surface px-6 py-16 text-center">
      <span aria-hidden className="grid size-14 place-items-center rounded-2xl bg-brand-100">
        <img src={feedbackIcon} alt="" draggable={false} className="size-8" />
      </span>
      <h2 className="font-display text-2xl font-medium text-ink">You are all caught up</h2>
      <p className="max-w-md text-base text-ink-muted">
        New notifications show up here. You can choose what we tell you in settings.
      </p>
      <SettingsButton isPrimary className="mt-2" />
    </div>
  );
}

type MarkRead = ((id: string) => void) | undefined;

function GroupedList({
  notifications,
  now,
  onMarkRead,
}: {
  notifications: AppNotification[];
  now?: Date;
  onMarkRead: MarkRead;
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-surface">
      {groupNotifications(notifications, now).map((group) => (
        <GroupSection key={group.label} label={group.label}>
          {group.items.map((notification) => (
            <NotificationRow
              key={notification.id}
              notification={notification}
              now={now}
              onMarkRead={onMarkRead}
            />
          ))}
        </GroupSection>
      ))}
    </div>
  );
}

function GroupSection({ label, children }: { label: string; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="bg-grey-50 px-6 py-3 text-base text-ink-muted">
        {label}
      </h2>
      <ul>{children}</ul>
    </section>
  );
}

function FlatList({
  notifications,
  now,
  onMarkRead,
}: {
  notifications: AppNotification[];
  now?: Date;
  onMarkRead: MarkRead;
}) {
  return (
    <ul
      aria-label="Unread notifications"
      className="overflow-hidden rounded-3xl border border-line bg-surface [&>li:first-child]:border-t-0"
    >
      {notifications.map((notification) => (
        <NotificationRow
          key={notification.id}
          notification={notification}
          now={now}
          onMarkRead={onMarkRead}
        />
      ))}
    </ul>
  );
}

/** Every notification, grouped by when it came, with a tab for just the unread ones. */
export function NotificationsPage({
  notifications = [],
  unreadCount: serverUnreadCount,
  onMarkAllRead,
  onMarkRead,
  status = "ready",
  onRetry,
  hasMore = false,
  onLoadMore,
  loadingMore = false,
  now,
}: {
  notifications?: AppNotification[];
  /** The server's unread count, which can be more than the loaded list holds. */
  unreadCount?: number;
  /** Left out when nothing can mark them read, which hides the button. */
  onMarkAllRead?: () => void;
  onMarkRead?: (id: string) => void;
  status?: "loading" | "error" | "ready";
  onRetry?: () => void;
  /** Whether older notifications are still to load. */
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  now?: Date;
}) {
  const unread = notifications.filter((notification) => !notification.read);
  const unreadCount = serverUnreadCount ?? countUnread(notifications);

  if (status === "loading") {
    return (
      <div role="status" className="flex flex-col gap-6">
        <h1 className="font-display text-4xl font-medium text-ink">Notifications</h1>
        <p className="text-base text-ink-muted">Loading your notifications…</p>
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="font-display text-4xl font-medium text-ink">Notifications</h1>
        <StateMessage
          kind="error"
          title="We couldn’t load your notifications"
          body="Check your connection and try again."
          action={
            onRetry && (
              <Button isPrimary={false} onClick={onRetry}>
                Try again
              </Button>
            )
          }
        />
      </div>
    );
  }

  const loadMore = hasMore && onLoadMore && (
    <Button isPrimary={false} onClick={onLoadMore} disabled={loadingMore} className="w-fit self-center">
      {loadingMore ? "Loading…" : "Show older notifications"}
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-4xl font-medium text-ink">Notifications</h1>
          <p className="text-base text-ink-muted">
            Updates about your pathway, openings and feedback.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {notifications.length > 0 && <SettingsButton isPrimary={false} />}
          {onMarkAllRead && unreadCount > 0 && <Button onClick={onMarkAllRead}>Mark all read</Button>}
        </div>
      </div>

      <Tabs.Root defaultValue="all" className="flex flex-col gap-6">
        <Tabs.List aria-label="Filter notifications" className="flex gap-4 border-b border-line">
          <Tabs.Trigger value="all" className={tabClass}>
            All
          </Tabs.Trigger>
          <Tabs.Trigger value="unread" className={tabClass}>
            Unread{" "}
            {unreadCount > 0 && (
              <span
                className={clsx(
                  "rounded-md bg-brand-100 px-2 py-0.5 text-sm font-medium text-brand-700",
                )}
              >
                {unreadCount}
              </span>
            )}
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="all" className="focus-ring flex flex-col gap-4 rounded-lg">
          {notifications.length > 0 ? (
            <GroupedList notifications={notifications} now={now} onMarkRead={onMarkRead} />
          ) : (
            <AllCaughtUp />
          )}
          {loadMore}
        </Tabs.Content>
        <Tabs.Content value="unread" className="focus-ring flex flex-col gap-4 rounded-lg">
          {unread.length > 0 ? (
            <FlatList notifications={unread} now={now} onMarkRead={onMarkRead} />
          ) : (
            !hasMore && <AllCaughtUp />
          )}
          {loadMore}
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
