import clsx from "clsx";
import type { DashboardDto } from "../../../lib/api/dashboard.api";
import {
  ACTIVITY_WEEKS,
  buildHeatmapCells,
  buildMonthLabels,
  parseIsoDate,
  type ActivityLevel,
} from "../activity.utils";

const LEVEL_CLASS: Record<ActivityLevel, string> = {
  0: "bg-grey-50",
  1: "bg-brand-200",
  2: "bg-brand-400",
  3: "bg-brand-500",
  4: "bg-brand-700",
};

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** What a screen reader hears instead of the grid, e.g. "7 activities on 2 days in the last year". */
function describeActivity(total: number, activeDays: number): string {
  if (total === 0) return "No activity yet";
  return `${plural(total, "activity", "activities")} on ${plural(activeDays, "day", "days")} in the last year`;
}

/** A year of days, a week per column, each shaded by how much was done. */
export function ActivityHeatmap({
  heatmap,
  today = new Date(),
}: {
  heatmap: DashboardDto["heatmap"];
  today?: Date;
}) {
  const cells = buildHeatmapCells(heatmap.days);
  const total = heatmap.days.reduce((sum, day) => sum + day.count, 0);
  const activeDays = heatmap.days.filter((day) => day.count > 0).length;
  const end = parseIsoDate(heatmap.to) ?? today;

  return (
    // Scrolls sideways on narrow screens, so it takes focus for keyboard scrolling.
    <div
      role="region"
      aria-label="Activity over the last year"
      tabIndex={0}
      className="focus-ring flex flex-col gap-3 overflow-x-auto rounded-3xl border border-line bg-surface p-4"
    >
      <div className="flex min-w-[40rem] flex-col gap-3">
        <div
          role="img"
          aria-label={describeActivity(total, activeDays)}
          style={{ gridTemplateColumns: `repeat(${ACTIVITY_WEEKS}, minmax(0, 1fr))` }}
          className="grid grid-flow-col grid-rows-7 gap-1"
        >
          {cells.map((cell, index) => (
            <span
              key={index}
              data-cell
              data-date={cell.date ?? undefined}
              data-level={cell.date ? cell.level : undefined}
              title={cell.date ? `${cell.count} on ${cell.date}` : undefined}
              aria-hidden
              className={clsx("aspect-square rounded-[3px]", LEVEL_CLASS[cell.level])}
            />
          ))}
        </div>
        <ol className="flex justify-between text-base text-ink-muted">
          {buildMonthLabels(end).map((month, index) => (
            <li key={`${month}-${index}`}>{month}</li>
          ))}
        </ol>
        {/* What the shades mean. Hidden from screen readers, which get the summary above. */}
        <div aria-hidden className="flex items-center justify-end gap-1.5 text-sm text-ink-muted">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span key={level} className={clsx("size-3 rounded-[3px]", LEVEL_CLASS[level])} />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
