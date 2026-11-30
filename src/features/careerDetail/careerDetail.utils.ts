import type {
  Career,
  DemandStat,
  PayBasis,
  PayPeriod,
  Statistic,
} from "../../types/career.types";
import type {
  PublicCareerDetailDto,
  PublicCareerOutlookDto,
} from "@/features/careerDetail/career.types";

export function getCareerInfo(careerId: string, careers: Career[]) {
  return (
    careers.find((c) => c.id === careerId && c.status === "published") ?? null
  );
}

export function groupByGeo(items: Statistic[]) {
  const byGeo = new Map<string, typeof items>();
  for (const item of items) {
    const list = byGeo.get(item.geography) ?? [];
    list.push(item);
    byGeo.set(item.geography, list);
  }
  return byGeo;
}

export function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export const payPeriodLabel: Record<PayPeriod, string> = {
  year: "per year",
  month: "per month",
  hour: "per hour",
  unspecified: "Pay period unspecified",
};

/** What each kind of figure means, shown with the figure (PRD FR-02). */
export const STAT_MEANING = {
  median: "Median pay: half of workers earn more, half earn less",
  range: "Middle half of pay: the 25th to the 75th percentile",
  demand: "Current hiring demand",
} as const;

/** "Projected change in jobs, 2023–2033", or without years when the source gives none. */
export function projectionMeaning(years: { base: number; projected: number } | undefined) {
  return years ? `Projected change in jobs, ${years.base}–${years.projected}` : "Projected change in jobs";
}

function numberOrNull(value: string | number | null | undefined) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (value === null || value === undefined) return null;
  const parsed = Number(value.replace(/[^0-9.-]/g, ""));
  return value.trim() && Number.isFinite(parsed) ? parsed : null;
}

function payPeriod(value: string | null): PayPeriod {
  const period = value?.toLowerCase();
  return period === "year" || period === "month" || period === "hour" ? period : "unspecified";
}

// The source's own wording: the API's MEDIUM stays "Medium".
const DEMAND_LABEL: Record<string, NonNullable<DemandStat["value"]>> = {
  LOW: "Low",
  MEDIUM: "Medium",
  MODERATE: "Moderate",
  HIGH: "High",
  VERY_HIGH: "Very high",
};

/** The API's demand level in the source's own words ("MEDIUM" → "Medium"), or null. */
export function demandLabel(level: string | null | undefined): DemandStat["value"] {
  return level ? (DEMAND_LABEL[level.toUpperCase()] ?? null) : null;
}

function outlookStats(outlook: PublicCareerOutlookDto): Statistic[] {
  const stats: Statistic[] = [];
  const median = numberOrNull(outlook.median);
  const percentile25 = numberOrNull(outlook.percentile25);
  const percentile75 = numberOrNull(outlook.percentile75);
  const basis = outlook.grossOrNet?.toLowerCase() ?? "";
  const experienceLevel = outlook.experienceLevel?.toLowerCase() ?? "";
  const meta = {
    id: outlook.id,
    // The public API names the source by id only, and an id means nothing to a reader.
    source: "",
    period: outlook.period ?? "",
    geography: outlook.geography,
    meaning:
      outlook.type === "SALARY" ? "Salary information" : "Career outlook",
  };

  if (outlook.type === "SALARY") {
    // Without a currency a figure can't be read, so it shows as unavailable rather than disappearing.
    const currency = outlook.currency ?? "";
    const salary = {
      ...meta,
      currency,
      payPeriod: payPeriod(outlook.payPeriod),
      basis: (basis === "gross" || basis === "net" ? basis : "unspecified") as PayBasis,
      ...(experienceLevel
        ? {
            experienceLevel: experienceLevel as
              "entry-level" | "mid-career" | "senior",
          }
        : {}),
    };
    stats.push({
      ...salary,
      kind: "salary-median",
      value: currency ? median : null,
      meaning: STAT_MEANING.median,
    });
    if (percentile25 !== null || percentile75 !== null) {
      stats.push({
        ...salary,
        id: `${outlook.id}-range`,
        kind: "salary-range",
        low: { label: "25th percentile", value: currency ? percentile25 : null },
        high: { label: "75th percentile", value: currency ? percentile75 : null },
        meaning: STAT_MEANING.range,
      });
    }
  }

  const hasGrowth =
    outlook.baseValue !== null || outlook.projectedValue !== null || outlook.growthPercent !== null;
  if (outlook.type === "EMPLOYMENT_GROWTH" || (outlook.type !== "SALARY" && hasGrowth)) {
    const years =
      outlook.baseYear !== null && outlook.projectedYear !== null
        ? { base: outlook.baseYear, projected: outlook.projectedYear }
        : undefined;
    let series: { label: string; value: number }[] | undefined;
    if (years && outlook.baseValue !== null && outlook.projectedValue !== null) {
      series = [
        { label: String(years.base), value: outlook.baseValue },
        {
          label: `${years.projected} (projected)`,
          value: outlook.projectedValue,
        },
      ];
    }
    stats.push({
      ...meta,
      id: `${outlook.id}-projection`,
      kind: "employment-projection",
      value: numberOrNull(outlook.growthPercent),
      series,
      years,
      // Agreed with the backend: employment values are thousands of jobs. The API has no unit field.
      seriesUnit: "thousand jobs",
      meaning: projectionMeaning(years),
    });
  }

  if (outlook.type === "DEMAND" || (outlook.type !== "SALARY" && outlook.demandLevel)) {
    stats.push({
      ...meta,
      id: `${outlook.id}-demand`,
      kind: "demand",
      value: outlook.demandLevel ? (DEMAND_LABEL[outlook.demandLevel.toUpperCase()] ?? null) : null,
      meaning: STAT_MEANING.demand,
    });
  }

  return stats;
}

/** "Source, 2025", leaving out whichever the API didn't give. */
export function describeSource(stat: Pick<Statistic, "source" | "period">): string {
  return [stat.source, stat.period].filter(Boolean).join(", ");
}

const titles = (items: { title: string }[]) =>
  items.map((item) => item.title).join(", ");

/**
 * GET /careers/{id} as the pages use it. The response doesn't repeat the career's
 * id, so it comes from the request. It names no pathway either: a career has a
 * roadmap when it has steps, and its roadmap is fetched by the career's id.
 */
export function toCareer(data: PublicCareerDetailDto, careerId: string): Career {
  const { overview, requirements } = data;
  const required = overview.skills.filter((skill) => skill.importance === "REQUIRED");
  const keySkills = titles((required.length ? required : overview.skills).map((s) => ({ title: s.name })));
  const hasRoadmap = overview.topicCount > 0;

  return {
    id: careerId,
    // Only published careers are served here.
    status: "published",
    title: overview.title,
    description: overview.description,
    // Not in this response. The catalogue's cards carry the levels.
    levels: [],
    tags: overview.skills.map((skill) => skill.name),
    roleSummary: overview.roleSummary ?? "",
    workActivities: overview.exampleActivities,
    entryConsiderations: [
      ...(keySkills ? [{ label: "Key skills", detail: keySkills }] : []),
      ...(requirements.courses.length
        ? [{ label: "Courses", detail: titles(requirements.courses) }]
        : []),
      ...(requirements.certifications.length
        ? [{ label: "Certifications", detail: titles(requirements.certifications) }]
        : []),
    ],
    roadmapId: hasRoadmap ? careerId : null,
    roadmapStepCount: hasRoadmap ? overview.topicCount : null,
    resourceCount: overview.resourceCount,
    field: null,
    stats: data.projection.flatMap(outlookStats),
  };
}
