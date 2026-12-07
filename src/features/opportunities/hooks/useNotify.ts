import { useMutation, useQueryClient } from "@tanstack/react-query";
import { notifyOnNewOpportunity } from "@/lib/api/opportunities.api";
import { queryKeys } from "@/lib/queryKeys";
import { useAuthStore } from "@/lib/stores/authStore";

export function useGetNotified() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id ?? "");
  const queryKey = queryKeys.settings.notificationPreferences.list(userId);

  return useMutation({
    mutationFn: notifyOnNewOpportunity,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey,
      });
    },
  });
}
