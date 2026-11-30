import {
  fetchNotificationPreference,
  PatchNotificationPreference,
} from "@/lib/api/settings.api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { useAuthStore } from "@/lib/stores/authStore";
import { retryUnlessClientError } from "@/lib/queryRetry";
import type {
  NotificationPreference,
  UpdatePreferenceParams,
} from "../settings.types";

const STALE_MS = 30 * 1000;

export function useNotificationPreference() {
  const userId = useAuthStore((state) => state.user?.id ?? "");

  return useQuery({
    queryKey: queryKeys.settings.notificationPreferences.list(userId),
    queryFn: fetchNotificationPreference,
    enabled: userId !== "",
    staleTime: STALE_MS,
    retry: retryUnlessClientError,
  });
}

export function useUpdatePreference() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id ?? "");
  const queryKey = queryKeys.settings.notificationPreferences.list(userId);

  return useMutation({
    mutationFn: ({ id, channel, enabled }: UpdatePreferenceParams) =>
      PatchNotificationPreference(id, channel, enabled),

    onMutate: async ({ id, channel, enabled }, context) => {
      await context.client.cancelQueries({ queryKey });

      const previousPreferences =
        context.client.getQueryData<NotificationPreference>(queryKey);

      context.client.setQueryData<NotificationPreference>(queryKey, (prev) => {
        if (!prev) return prev;

        return {
          ...prev,
          [id]: {
            ...prev[id],
            [channel]: enabled,
          },
        };
      });
      return { previousPreferences };
    },

    onError: (_error, _variables, context) => {
      if (context?.previousPreferences) {
        queryClient.setQueryData(queryKey, context.previousPreferences);
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey,
      });
    },
  });
}
