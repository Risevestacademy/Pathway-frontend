import clsx from "clsx";
import { Compass, Flame } from "lucide-react";
import { useDashboard } from "../features/dashboard/hooks/useDashboard";

/** The signed-in person's XP and day streak, from the dashboard. Nothing until we have them. */
export function XpStreakPill({ className }: { className?: string }) {
  const { state } = useDashboard();
  if (state.kind !== "ready") return null;
  const { totals, streak } = state.dashboard;

  return (
    <div
      role="group"
      aria-label="Your XP and streak"
      className={clsx(
        "h-10 shrink-0 items-center divide-x divide-grey-100 rounded-lg border border-grey-100 text-base font-medium whitespace-nowrap text-grey-600",
        className,
      )}
    >
      <span className="flex items-center gap-1.5 px-3">
        <Compass aria-hidden className="size-4 text-brand-500" />
        {totals.xp.toLocaleString("en")} XP
      </span>
      <span className="flex items-center gap-1.5 px-3">
        <Flame aria-hidden className="size-4 text-warning-600" />
        {streak.current}
        <span className="sr-only">-day streak</span>
      </span>
    </div>
  );
}
