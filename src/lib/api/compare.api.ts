import { api } from "./axios";

export interface ComparisonSourceDto {
  name: string;
  url: string | null;
  /** When the source was last checked. Older responses leave it out. */
  lastCheckedAt?: string | null;
}

/** The salary the backend compares: the entry-level one, else the earliest. */
export interface ComparisonSalaryDto {
  geography: string;
  period: string;
  experienceLevel: string | null;
  median: string | null;
  currency: string | null;
  payPeriod: string | null;
  grossOrNet: string | null;
  source: ComparisonSourceDto | null;
}

export interface ComparisonDemandDto {
  geography: string;
  period: string;
  demandLevel: string | null;
  source: ComparisonSourceDto | null;
}

/** Why two figures can't be compared. */
export type OutlookMismatchReason = "MISSING_VALUE" | "GEOGRAPHY" | "PERIOD" | "CURRENCY" | "PAY_PERIOD";

export interface OutlookComparabilityDto {
  comparable: boolean;
  /** Empty when comparable. */
  reasons: OutlookMismatchReason[];
}

/**
 * One career as the comparison returns it. Only the fields the web uses are typed:
 * `skillMatch` is left out on purpose until it counts only skills the user has
 * and drops its percentage (backend request R-06; PRD FR-10).
 */
export interface ComparedCareerDto {
  id: string;
  title: string;
  salary: ComparisonSalaryDto | null;
  demand: ComparisonDemandDto | null;
}

export interface CareerComparisonDto {
  /** In the order of the ids asked for. */
  careers: ComparedCareerDto[];
  outlook: {
    salary: OutlookComparabilityDto;
    demand: OutlookComparabilityDto;
  };
}

/** GET /careers/compare: two careers, with whether their pay and demand can be compared. */
export async function fetchCareerComparison(firstId: string, secondId: string): Promise<CareerComparisonDto> {
  const { data } = await api.get<CareerComparisonDto>("/careers/compare", {
    params: { ids: `${firstId},${secondId}` },
  });
  return data;
}
