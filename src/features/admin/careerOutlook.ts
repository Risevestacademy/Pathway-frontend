import type { SessionChange } from "./adminSessions.types";
import { draftedEdits, toEditChanges, type Edit } from "./keyedEdits";

export type OutlookType = "SALARY" | "EMPLOYMENT_GROWTH" | "DEMAND";
export type DemandLevel = "LOW" | "MEDIUM" | "HIGH";

/** One row of pay, growth or demand figures. Money and percentages are strings. */
export interface OutlookFields {
  type: OutlookType;
  geography: string;
  period: string;
  sourceId: string | null;
  median: string | null;
  percentile25: string | null;
  percentile75: string | null;
  currency: string | null;
  payPeriod: string | null;
  grossOrNet: string | null;
  experienceLevel: string | null;
  baseYear: number | null;
  baseValue: number | null;
  projectedYear: number | null;
  projectedValue: number | null;
  growthPercent: string | null;
  demandLevel: DemandLevel | null;
  /** Only on a new row: the career it belongs to. */
  careerId?: string;
}

export interface OutlookRow extends OutlookFields {
  id: string;
}

export type OutlookEdits = Record<string, Edit<OutlookFields>>;

export const OUTLOOK_TYPE_LABEL: Record<OutlookType, string> = {
  SALARY: "Salary",
  EMPLOYMENT_GROWTH: "Employment growth",
  DEMAND: "Demand",
};

export const DEMAND_LABEL: Record<DemandLevel, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

const FIGURES = {
  SALARY: [
    "median",
    "percentile25",
    "percentile75",
    "currency",
    "payPeriod",
    "grossOrNet",
    "experienceLevel",
  ],
  EMPLOYMENT_GROWTH: [
    "baseYear",
    "baseValue",
    "projectedYear",
    "projectedValue",
    "growthPercent",
  ],
  DEMAND: ["demandLevel"],
} as const satisfies Record<OutlookType, readonly (keyof OutlookFields)[]>;

export const emptyOutlook = (): OutlookFields => ({
  type: "SALARY",
  geography: "",
  period: "",
  sourceId: null,
  median: null,
  percentile25: null,
  percentile75: null,
  currency: null,
  payPeriod: null,
  grossOrNet: null,
  experienceLevel: null,
  baseYear: null,
  baseValue: null,
  projectedYear: null,
  projectedValue: null,
  growthPercent: null,
  demandLevel: null,
});

/** The row without figures typed in before its type was changed. */
export function forType(row: OutlookFields): OutlookFields {
  const others = Object.entries(FIGURES)
    .filter(([type]) => type !== row.type)
    .flatMap(([, keys]) => keys);
  return { ...row, ...Object.fromEntries(others.map((key) => [key, null])) };
}

/** The headline figure of a row, for the list. */
export function outlookSummary(row: OutlookFields): string {
  if (row.type === "DEMAND") return row.demandLevel ? DEMAND_LABEL[row.demandLevel] : "—";
  if (row.type === "EMPLOYMENT_GROWTH") {
    return row.growthPercent ? `${row.growthPercent}%` : "—";
  }
  return row.median ? [row.currency, row.median].filter(Boolean).join(" ") : "—";
}

export const toOutlookChanges = (edits: OutlookEdits) => toEditChanges("OUTLOOK", edits);

export const draftedOutlook = (changes: SessionChange[]): OutlookEdits =>
  draftedEdits<OutlookFields>("OUTLOOK", changes);
