import { groupByGeo } from "../careerDetail.utils";
import type { Statistic } from "@/types/career.types";
import { MapPin } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { StatCard, Unavailable } from "./StatCard";

export default function StatGroup({
  title,
  stats,
  emptyText,
}: {
  title: string;
  stats: Statistic[];
  /** Shown when there are no figures, so the group says so instead of disappearing. */
  emptyText: string;
}) {
  const heading = (
    <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-subtle">
      {title}
    </h3>
  );
  if (stats.length === 0) {
    return (
      <div>
        {heading}
        <Card className="flex items-center gap-2 p-4 text-sm text-ink-muted">
          <Unavailable what={title.toLowerCase()} />
          {emptyText}
        </Card>
      </div>
    );
  }
  const byGeo = groupByGeo(stats);
  return (
    <div>
      {heading}
      <div className="grid gap-5">
        {[...byGeo].map(([geo, list]) => (
          <div key={geo}>
            <p className="mb-2 inline-flex items-center gap-1 text-sm font-medium text-ink">
              <MapPin className="size-4 text-ink-subtle" /> {geo}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {list.map((s) => (
                <StatCard key={s.id} stat={s} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
