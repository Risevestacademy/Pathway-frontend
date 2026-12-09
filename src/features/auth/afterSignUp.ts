import type { AuthUser } from "../../lib/api/auth.api";

/**
 * Where a new account lands. Someone without a career stage hasn't been through
 * onboarding yet, so they start there; anyone else (e.g. an existing Google
 * account used on the sign-up page) goes straight to the catalogue.
 */
export function afterSignUpPath(user: Pick<AuthUser, "careerStage">) {
  return user.careerStage ? "/careers" : "/careers/onboarding";
}
