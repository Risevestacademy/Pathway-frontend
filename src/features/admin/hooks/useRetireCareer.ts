import { useMutation, useQueryClient } from "@tanstack/react-query";
import { retireAdminCareer } from "../../../lib/api/adminCareers.api";
import { queryKeys } from "../../../lib/queryKeys";
import { useAdminStore } from "../adminStore";

/** Retires a published career on the server. Mutate with the career id. */
export function useRetireCareer() {
  const queryClient = useQueryClient();
  const clearStatus = useAdminStore((s) => s.clearStatus);

  return useMutation({
    mutationFn: (id: string) => retireAdminCareer(id),
    onSuccess: (_, id) => {
      // A status once kept in this browser would hide the server's.
      clearStatus(id);
      return Promise.all(
        [queryKeys.admin.careers.all, queryKeys.careers.all, queryKeys.careers.details].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}
