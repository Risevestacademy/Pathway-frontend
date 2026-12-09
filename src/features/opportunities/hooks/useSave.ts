import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  setSavedOpportunity,
  removeSavedOpportunity,
} from "@/lib/api/opportunities.api";
import { useRouter } from "@tanstack/react-router";
import { queryKeys } from "@/lib/queryKeys";

export function useSaveOpportunity(onSuccess: () => void) {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (opportunityId: string) => {
      return setSavedOpportunity(opportunityId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.opportunities.list({ saved: true }),
        refetchType: "all",
      });
      onSuccess();
      router.invalidate();
    },
  });
}

export function useRemoveOpportunity(onSuccess: () => void) {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (opportunityId: string) => {
      return removeSavedOpportunity(opportunityId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.opportunities.list({ saved: true }),
        refetchType: "all",
      });
      onSuccess();
      router.invalidate();
    },
  });
}
