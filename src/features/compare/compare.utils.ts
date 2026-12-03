import type {
  CareerComparisonDto,
  ComparedCareerDto,
  OutlookComparabilityDto,
  OutlookMismatchReason,
} from "@/lib/api/compare.api";
import type {
  Career,
  DemandStat,
  ProjectionStat,
  SalaryMedianStat,
} from "@/types/career.types";

export const MAX_COMPARE = 2;

export const MAX_SKILLS_SHOWN = 8;

export function selectedIds(
  a: string | undefined,
  b: string | undefined,
): string[] {
  const ids: string[] = [];
  for (const id of [a, b]) {
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids.slice(0, MAX_COMPARE);
}

export function toggleSelection(
  ids: string[],
  id: string,
): { ids: string[]; blocked: boolean } {
  if (ids.includes(id)) {
    return { ids: ids.filter((existing) => existing !== id), blocked: false };
  }
  if (ids.length >= MAX_COMPARE) return { ids, blocked: true };
  return { ids: [...ids, id], blocked: false };
}

export function toSlots(ids: string[]): {
  a: string | undefined;
  b: string | undefined;
} {
  return { a: ids[0], b: ids[1] };
}

export function commonSkills(first: string[], second: string[]): string[] {
  const inSecond = new Set(second.map((skill) => skill.trim().toLowerCase()));
  const seen = new Set<string>();
  return first.filter((skill) => {
    const key = skill.trim().toLowerCase();
    if (!inSecond.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function splitSkills(
  skills: string[],
  max = MAX_SKILLS_SHOWN,
): { shown: string[]; hidden: number } {
  return {
    shown: skills.slice(0, max),
    hidden: Math.max(0, skills.length - max),
  };
}

export function salaryMedians(career: Career): SalaryMedianStat[] {
  return career.stats.filter(
    (stat): stat is SalaryMedianStat => stat.kind === "salary-median",
  );
}

export function projectionStat(career: Career): ProjectionStat | undefined {
  return career.stats.find(
    (stat): stat is ProjectionStat => stat.kind === "employment-projection",
  );
}

export function demandStat(career: Career): DemandStat | undefined {
  return career.stats.find(
    (stat): stat is DemandStat => stat.kind === "demand",
  );
}

const MISMATCH_WORDS: Partial<Record<OutlookMismatchReason, string>> = {
  GEOGRAPHY: "region",
  PERIOD: "period",
  CURRENCY: "currency",
  PAY_PERIOD: "pay period",
};

/**
 * The note under a row whose two figures the backend says can't be compared
 * (PRD FR-11), e.g. "Not directly comparable: different region and currency."
 * Null when they can be, or when one is simply missing, which its cell already says.
 */
export function mismatchNote(comparability: OutlookComparabilityDto | undefined): string | null {
  if (!comparability || comparability.comparable) return null;
  const words = comparability.reasons.flatMap((reason) => MISMATCH_WORDS[reason] ?? []);
  if (words.length === 0) return null;
  const list = words.length === 1 ? words[0] : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
  return `Not directly comparable: different ${list}.`;
}

/** The comparison's entry for a career, by id. */
export function comparedCareer(
  comparison: CareerComparisonDto | undefined,
  careerId: string,
): ComparedCareerDto | undefined {
  // Tolerates a body without careers, so an odd response shows "unavailable" rather than crashing.
  return comparison?.careers?.find((career) => career.id === careerId);
}

export function stepCountLabel(count: number): string {
  return `${count} ${count === 1 ? "step" : "steps"}`;
}