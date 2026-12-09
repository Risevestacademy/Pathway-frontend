import { useUpdateProfile } from "@/features/profile/hooks/useUpdateProfile";
import { CAREER_INTERESTS_MAX, type UpdateProfileInput } from "@/lib/api/users.api";
import { selectIsAuthenticated, useAuthStore } from "@/lib/stores/authStore";

/**
 * Signed in, onboarding answers are saved to the profile, so a new account
 * starts from them. Signed out, they stay in this tab only (PRD FR-01) and
 * saving does nothing.
 */
export function useSaveOnboardingAnswers() {
  const signedIn = useAuthStore(selectIsAuthenticated);
  const savedInterests = useAuthStore((s) => s.user?.careerInterests);
  const update = useUpdateProfile();

  const save = async (input: UpdateProfileInput) => {
    if (!signedIn || Object.keys(input).length === 0) return;
    await update.mutateAsync(input);
  };

  /** The profile's interests with `slug` added, so onboarding never drops ones set on Profile. */
  const interestsWith = (slug: string) => {
    const current = (savedInterests ?? []).map((i) => i.slug);
    return current.includes(slug) ? current : [...current, slug].slice(-CAREER_INTERESTS_MAX);
  };

  return { save, interestsWith, signedIn, isPending: update.isPending, isError: update.isError };
}
