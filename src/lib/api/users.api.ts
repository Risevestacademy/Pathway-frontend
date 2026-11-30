import { api } from "./axios";
import type { ApiTargetLevel } from "../../features/catalog/catalog.types";

export interface UserProfile {
  id: string;
  email: string;
  role: string;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  emailVerified: boolean;
  createdAt: string;
  /** Skills the learner added to their profile. Skill check answers are kept apart. */
  skills?: Array<{ id: string; name: string }>;
  /** API level, e.g. "RECENT_GRAD". */
  careerStage?: ApiTargetLevel | null;
  /** A value from GET /onboarding/options `educationLevels`. */
  educationLevel?: string | null;
  institution?: string | null;
  courseOfStudy?: string | null;
  /** A value from GET /onboarding/options `experienceOptions`. */
  experienceYears?: string | null;
  /** A value from GET /onboarding/options `internshipOptions`. */
  internshipCount?: string | null;
  careerInterests?: Array<{ id: string; name: string; slug: string }>;
}

/** PATCH /users/me. Leave a field out to keep it; null clears it. */
export interface UpdateProfileInput {
  firstName?: string;
  lastName?: string | null;
  careerStage?: ApiTargetLevel | null;
  educationLevel?: string | null;
  institution?: string | null;
  courseOfStudy?: string | null;
  experienceYears?: string | null;
  internshipCount?: string | null;
  /** Field slugs from GET /fields. */
  careerInterests?: string[] | null;
}

/** The most career interests the API accepts. */
export const CAREER_INTERESTS_MAX = 20;

export async function fetchProfile(): Promise<UserProfile> {
  const { data } = await api.get<UserProfile>("/auth/me");
  return data;
}

export async function updateProfile(input: UpdateProfileInput): Promise<UserProfile> {
  const { data } = await api.patch<UserProfile>("/users/me", input);
  return data;
}

/** PATCH /users/me. Stores whether the backend may send analytics events for this account. */
export async function updateAnalyticsEnabled(analyticsEnabled: boolean): Promise<void> {
  await api.patch("/users/me", { analyticsEnabled });
}
