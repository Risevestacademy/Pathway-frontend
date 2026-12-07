import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { queryKeys } from "@/lib/queryKeys";
import { fetchOpportunity } from "@/lib/api/opportunities.api";
import { selectIsAuthenticated, selectIsRestoringSession, useAuthStore } from "@/lib/stores/authStore";

/**
 * One listing, for the public pages (the in-app page loads it in its route loader instead).
 * Waits for a reload's session restore, so a signed-in visitor's first request already
 * carries their token and comes back with `isSaved`.
 */
export function useOpportunity(id: string) {
  const signedIn = useAuthStore(selectIsAuthenticated);
  const restoringSession = useAuthStore(selectIsRestoringSession);

  return useQuery({
    queryKey: queryKeys.opportunities.detail(id, signedIn),
    queryFn: () => fetchOpportunity(id),
    enabled: !restoringSession,
    staleTime: 5 * 60 * 1000,
    // A missing or malformed id won't fix itself on a retry.
    retry: (failureCount, error) => !isNotFound(error) && failureCount < 2,
  });
}

/** The backend answers 404 for an unknown, draft or withdrawn listing, and 400 for a malformed id. */
export function isNotFound(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  return status === 404 || status === 400;
}
