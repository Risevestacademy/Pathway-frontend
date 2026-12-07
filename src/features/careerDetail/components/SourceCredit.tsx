import type { StatMeta } from "@/types/career.types";
import { formatCheckedDate } from "../careerDetail.utils";

/** The source's name, linked to it when it has an address. */
export function SourceName({
  name,
  url,
  className = "focus-ring rounded underline underline-offset-2",
}: {
  name: string;
  url?: string | null;
  className?: string;
}) {
  if (!url) return <>{name}</>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={className}>
      {name}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

type SourceDetails = Pick<StatMeta, "source" | "sourceUrl" | "sourceCheckedAt" | "period">;

/**
 * "BLS Occupational Outlook · May 2024 · checked 14 Oct 2026", leaving out
 * whatever isn't known. The source is linked when it has an address.
 */
export function SourceLine({ stat }: { stat: SourceDetails }) {
  const checked = formatCheckedDate(stat.sourceCheckedAt);
  const parts = [
    stat.source ? <SourceName key="name" name={stat.source} url={stat.sourceUrl} /> : null,
    stat.period || null,
    checked ? `checked ${checked}` : null,
  ].filter(Boolean);

  return (
    <>
      {parts.map((part, index) => (
        <span key={index}>
          {index > 0 && " · "}
          {part}
        </span>
      ))}
    </>
  );
}
