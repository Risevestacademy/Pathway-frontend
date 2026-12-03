import type { CareerLevel } from "@/types/career.types";

// export interface SessionProfile {
//   level: CareerLevel | null;
//   education: { degree: string; field: string };
//   experience: { years: string; internships: string };
//   skills: string[];
//   interest: string | null;
// }

/** A published career as returned by GET /careers. */
export interface CareerListItem {
  id: string;
  slug: string;
  title: string;
  /** The one-line summary shown on its card. */
  description: string;
  iconKey: string | null;
  targetLevels: ApiTargetLevel[];
  /** Steps in its pathway. */
  topicCount: number;
  resourceCount: number;
}

/** GET /careers. The totals cover the whole catalogue, whatever the filters. */
export interface CareerListResponse {
  totals: { pathways: number; topics: number; resources: number };
  items: CareerListItem[];
}

/** A career field as returned by GET /fields. */
export interface CareerField {
  id: string;
  name: string;
  slug: string;
}

export type ApiTargetLevel = "STUDENT" | "RECENT_GRAD" | "EARLY_CAREER";

const LEVEL_TO_API: Record<CareerLevel, ApiTargetLevel> = {
  "university-student": "STUDENT",
  "recent-graduate": "RECENT_GRAD",
  "early-career": "EARLY_CAREER",
};

export function toApiLevel(level: CareerLevel | null): ApiTargetLevel | undefined {
  return level ? LEVEL_TO_API[level] : undefined;
}

/** The app's level for an API target level; null for none or a value the app doesn't know. */
export function fromApiLevel(level: string | null | undefined): CareerLevel | null {
  const match = (Object.keys(LEVEL_TO_API) as CareerLevel[]).find((id) => LEVEL_TO_API[id] === level);
  return match ?? null;
}

/** Select value for "no interest", since Radix Select can't use an empty value. */
export const NO_INTEREST = "none";

/** One dropdown choice from GET /onboarding/options. */
export interface OnboardingOption {
  value: string;
  label: string;
}

export interface OnboardingSkill {
  id: string;
  name: string;
  description: string | null;
}

/** Everything the onboarding screens need, from GET /onboarding/options. */
export interface OnboardingOptions {
  educationLevels: OnboardingOption[];
  internshipOptions: OnboardingOption[];
  experienceOptions: OnboardingOption[];
  skills: OnboardingSkill[];
  fields: CareerField[];
}