export type ContentStatus = "draft" | "published" | "retired";

export type CareerLevel =
  "university-student" | "recent-graduate" | "early-career";

export const CAREER_LEVELS: {
  id: CareerLevel;
  label: string;
  blurb: string;
}[] = [
  {
    id: "university-student",
    label: "University student",
    blurb: "Currently studying and exploring options",
  },
  {
    id: "recent-graduate",
    label: "Recent graduate",
    blurb: "Finished studies within the last couple of years",
  },
  {
    id: "early-career",
    label: "Early-career professional",
    blurb: "A few years into work and looking ahead",
  },
];

export interface StatMeta {
  id: string;
  /** The source's name, or "" when the figure has none. */
  source: string;
  /** A link to the source, when recorded. */
  sourceUrl?: string | null;
  /** When the source was last checked (ISO date), when recorded. */
  sourceCheckedAt?: string | null;
  period: string;
  geography: string;
  meaning: string;
}

/** "unspecified" when the source doesn't say, rather than guessing a year. */
export type PayPeriod = "year" | "month" | "hour" | "unspecified";
export type ExperienceScope = "entry-level" | "mid-career" | "senior";
export type PayBasis = "gross" | "net" | "unspecified";

interface SalaryMeta extends StatMeta {
  /** Empty when the source gives none; the figures are then shown as unavailable. */
  currency: string;
  payPeriod: PayPeriod;
  experienceLevel?: ExperienceScope;
  basis: PayBasis;
}

export interface SalaryMedianStat extends SalaryMeta {
  kind: "salary-median";
  value: number | null;
}

export interface SalaryRangeStat extends SalaryMeta {
  kind: "salary-range";
  low: { label: string; value: number | null };
  high: { label: string; value: number | null };
}

export interface ProjectionStat extends StatMeta {
  kind: "employment-projection";
  value: number | null;
  series?: { label: string; value: number }[];
  seriesUnit?: string;
  /** The years the projection runs between, when the source gives them. */
  years?: { base: number; projected: number };
}

export interface DemandStat extends StatMeta {
  kind: "demand";
  value: "Low" | "Medium" | "Moderate" | "High" | "Very high" | null;
}

export type SalaryStat = SalaryMedianStat | SalaryRangeStat;
export type OutlookStat = ProjectionStat | DemandStat;
export type Statistic = SalaryStat | OutlookStat;

export interface EntryConsideration {
  label: string;
  detail: string;
}

export interface Career {
  id: string;
  slug?: string;
  status: ContentStatus;
  title: string;
  description: string;
  levels: CareerLevel[];
  interest?: string | null;
  level?: CareerLevel | null;
  tags: string[];
  roleSummary: string;
  workActivities: string[];
  entryConsiderations: EntryConsideration[];
  /** What to fetch the career's roadmap by, or null when it has none yet. */
  roadmapId: string | null;
  stats: Statistic[];
  /** Absent on mock data. */
  field?: { name: string; slug: string } | null;
  roadmapStepCount?: number | null;
  /** How many resources the career's roadmap links to. */
  resourceCount?: number | null;
}
