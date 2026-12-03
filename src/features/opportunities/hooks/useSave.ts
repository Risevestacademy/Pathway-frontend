import { useMutation } from "@tanstack/react-query";
import {
  setSavedOpportunity,
  removeSavedOpportunity,
} from "@/lib/api/opportunities.api";
import { useRouter } from "@tanstack/react-router";

export function useSaveOpportunity(onSuccess: () => void) {
  const router = useRouter();
  return useMutation({
    mutationFn: (opportunityId: string) => {
      return setSavedOpportunity(opportunityId);
    },
    onSuccess: async () => {
      await router.invalidate();
      onSuccess();
    },
  });
}

export function useRemoveOpportunity(onSuccess: () => void) {
  const router = useRouter();
  return useMutation({
    mutationFn: (opportunityId: string) => {
      return removeSavedOpportunity(opportunityId);
    },
    onSuccess: async () => {
      await router.invalidate();
      onSuccess();
    },
  });
}
