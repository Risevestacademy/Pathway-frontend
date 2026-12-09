import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchSavedCareers,
  removeSavedCareer,
  saveCareer,
} from "../../../lib/api/savedCareers.api";
import { queryKeys } from "../../../lib/queryKeys";
import { retryUnlessClientError } from "../../../lib/queryRetry";
import { useProgressUserId } from "../../progress/hooks/useCareerProgress";

export function useSavedCareers() {
  const { userId, isHydrating } = useProgressUserId();
  const query = useQuery({
    queryKey: queryKeys.progress.savedCareers(userId ?? ""),
    queryFn: fetchSavedCareers,
    enabled: userId !== null,
    staleTime: 30 * 1000,
    retry: retryUnlessClientError,
  });
  return { query, signedOut: userId === null && !isHydrating };
}

/** Saves or removes a career. Mutate with whether it should end up saved. */
export function useSetCareerSaved(careerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (saved: boolean) =>
      saved ? saveCareer(careerId) : removeSavedCareer(careerId),
    // Saved pathways and progress depend on the saves too.
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.progress.all }),
  });
}
