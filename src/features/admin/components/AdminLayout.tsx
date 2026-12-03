import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import clsx from "clsx";
import type { ReactNode } from "react";
import {
  Bell,
  BriefcaseBusiness,
  CircleAlert,
  Info,
  LayoutGrid,
  SquareCheckBig,
  UsersRound,
} from "lucide-react";
import avatar from "../../../assets/images/admin-avatar.png";
import { isOpenFeedback } from "../adminFeedback.types";
import { useAdminFeedback } from "../hooks/useAdminFeedback";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { useReviewQueue } from "../hooks/useEditSessions";

const navClass =
  "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium focus-ring";

/** `more` marks a count that is only what has been loaded so far. */
function CountBadge({ count, more }: { count: number; more?: boolean }) {
  if (count === 0) return null;
  return (
    <span className="grid min-w-5 place-items-center rounded-pill bg-danger-600 px-1.5 text-xs font-semibold text-white">
      {more ? `${count}+` : count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

/** Reviews, reports and the team (members and invites) come from the API; careers and drafts are saved in this browser only. */
const API_BACKED_PATHS = ["/admin/reviews", "/admin/reports", "/admin/team"];

function LocalPreviewNotice() {
  const onApiBackedPage = useRouterState({
    select: (s) => API_BACKED_PATHS.some((path) => s.location.pathname.startsWith(path)),
  });
  if (onApiBackedPage) return null;
  return (
    <p
      role="note"
      className="flex items-center gap-2 border-b border-line bg-warning-50 px-page-mobile py-2 text-sm text-ink sm:px-page-tablet lg:px-8"
    >
      <Info className="size-4 shrink-0" aria-hidden />
      <span>
        <strong className="font-semibold">Local preview only.</strong> Careers and drafts are
        saved in this browser, not to the server, until the backend supports them.
      </span>
    </p>
  );
}

export function AdminLayout() {
  const { fullName, canReview } = useCurrentMember();
  const reviewQueue = useReviewQueue({ enabled: canReview });
  const openReports = useAdminFeedback().data?.filter(isOpenFeedback).length ?? 0;

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-page-mobile py-4 sm:px-page-tablet lg:px-8">
        <nav
          aria-label="Admin"
          className="flex items-center gap-1 overflow-x-auto rounded-xl bg-surface-muted p-1"
        >
          <Link
            to="/admin"
            activeOptions={{ exact: true }}
            className={clsx(navClass, "text-ink-muted")}
            activeProps={{ className: "bg-grey-900 !text-white" }}
          >
            <LayoutGrid className="size-5" aria-hidden />
            Overview
          </Link>
          <Link
            to="/admin/careers"
            className={clsx(navClass, "text-ink-muted")}
            activeProps={{ className: "bg-grey-900 !text-white" }}
          >
            <BriefcaseBusiness className="size-5" aria-hidden />
            Careers
          </Link>
          <Link
            to="/admin/reviews"
            className={clsx(navClass, "text-ink-muted")}
            activeProps={{ className: "bg-grey-900 !text-white" }}
          >
            <SquareCheckBig className="size-5" aria-hidden />
            Reviews
            <CountBadge count={reviewQueue.data?.length ?? 0} more={reviewQueue.hasNextPage} />
          </Link>
          <Link
            to="/admin/reports"
            className={clsx(navClass, "text-ink-muted")}
            activeProps={{ className: "bg-grey-900 !text-white" }}
          >
            <CircleAlert className="size-5" aria-hidden />
            Reports
            <CountBadge count={openReports} />
          </Link>
          <Link
            to="/admin/team"
            className={clsx(navClass, "text-ink-muted")}
            activeProps={{ className: "bg-grey-900 !text-white" }}
          >
            <UsersRound className="size-5" aria-hidden />
            Team
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Notifications"
            className="grid size-10 place-items-center rounded-pill border border-line-strong text-ink-muted focus-ring"
          >
            <Bell className="size-5" aria-hidden />
          </button>
          <span className="max-w-48 truncate rounded-lg bg-brand-50 px-4 py-2 text-sm font-medium text-brand-700">
            {fullName || "Admin"}
          </span>
          <img
            src={avatar}
            alt=""
            aria-hidden
            draggable={false}
            className="size-10 rounded-pill object-cover"
          />
        </div>
      </header>

      <LocalPreviewNotice />
      <Outlet />
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-ink-muted">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
