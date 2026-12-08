import { MapPin } from "lucide-react";
import { OutlookCard, SalaryCard } from "@/features/explore/components/profile/OutlookSection";
import { geoChip } from "@/features/explore/components/profile/profile.styles";
import { ReportIssueLink } from "@/features/feedback/components/ReportIssueLink";
import type {
  Career,
  DemandStat,
  ProjectionStat,
  SalaryMedianStat,
  SalaryRangeStat,
} from "@/types/career.types";

const heading = "font-display text-xl leading-7 font-medium text-ink";
const grid = "mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-2";

// Learners are told when we have nothing for home, rather than left to read another country's figure.
const HOME = "Nigeria";

const coversHome = (stats: { geography: string }[]) =>
  stats.some((stat) => stat.geography.includes(HOME));

function NotAvailable({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-grey-100 bg-grey-50 p-6">
      <span className={geoChip}>
        <MapPin aria-hidden className="size-3.5" strokeWidth={1.75} />
        {HOME}
      </span>
      <p className="mt-4 text-body-lg text-ink">{title}</p>
      <p className="mt-2 text-base leading-6 text-grey-600">{body}</p>
    </div>
  );
}

// Each figure keeps its own place and source; figures from different places are never blended.
export default function CareerProjection({ career }: { career: Career }) {
  const medians = career.stats.filter((s): s is SalaryMedianStat => s.kind === "salary-median");
  const ranges = career.stats.filter((s): s is SalaryRangeStat => s.kind === "salary-range");
  const projections = career.stats.filter(
    (s): s is ProjectionStat => s.kind === "employment-projection",
  );
  const demands = career.stats.filter((s): s is DemandStat => s.kind === "demand");
  const places = [...new Set([...projections, ...demands].map((s) => s.geography))];

  return (
    <div className="rounded-[20px] border border-grey-100 bg-surface p-6">
      <section aria-labelledby="pay-title">
        <h2 id="pay-title" className={heading}>
          Pay &amp; Job outlook
        </h2>
        <div className={grid}>
          {medians.map((median) => (
            <SalaryCard
              key={median.id}
              median={median}
              range={ranges.find((r) => r.id === `${median.id}-range`)}
            />
          ))}
          {!coversHome(medians) && (
            <NotAvailable
              title={`Pay data for ${HOME} is not available yet`}
              body={`We only show pay from a named source, and we don’t have one for this role in ${HOME} yet. Figures from elsewhere don’t convert to local pay.`}
            />
          )}
        </div>
      </section>

      <section aria-labelledby="growth-title" className="mt-8">
        <h2 id="growth-title" className={heading}>
          Career Growth
        </h2>
        <div className={grid}>
          {places.map((place) => (
            <OutlookCard
              key={place}
              geography={place}
              projection={projections.find((s) => s.geography === place)}
              demand={demands.find((s) => s.geography === place)}
            />
          ))}
          {!coversHome([...projections, ...demands]) && (
            <NotAvailable
              title="Growth outlook not available"
              body={`We don’t have an outlook from a named source for this role in ${HOME} yet.`}
            />
          )}
        </div>
      </section>

      <div className="mt-6 border-t border-grey-100 pt-5">
        <ReportIssueLink
          subject="pay or outlook data"
          section="OUTLOOK"
          careerId={career.id}
          about={`${career.title} · Pay and job outlook`}
        />
      </div>
    </div>
  );
}
