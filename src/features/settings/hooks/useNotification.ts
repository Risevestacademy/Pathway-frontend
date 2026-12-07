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
    mutationKey: queryKeys.settings.notificationPreferences.update,
    mutationFn: ({ id, channel, enabled }: UpdatePreferenceParams) =>
      PatchNotificationPreference(id, channel, enabled),

    onMutate: async ({ id, channel, enabled }, context) => {
      await context.client.cancelQueries({ queryKey });

      const previousValue =
        context.client.getQueryData<NotificationPreference>(queryKey)?.[id]?.[
          channel
        ];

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
      return { id, channel, previousValue };
    },

    onError: (_error, _variables, context) => {
      if (!context || context.previousValue === undefined) return;

      queryClient.setQueryData(
        queryKey,
        (old: NotificationPreference | undefined) => {
          if (!old) return old;

          return {
            ...old,
            [context.id]: {
              ...old[context.id],
              [context.channel]: context.previousValue,
            },
          };
        },
      );
    },

    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey,
      });
    },
  });
}

export function useClearMutationErrors() {
  const queryClient = useQueryClient();

  return () => {
    const failedMutations = queryClient.getMutationCache().findAll({
      mutationKey: queryKeys.settings.notificationPreferences.update,
      status: "error",
    });

    failedMutations.forEach((mutation) => {
      queryClient.getMutationCache().remove(mutation);
    });
  };
}
