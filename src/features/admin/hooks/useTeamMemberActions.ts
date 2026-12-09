import { useMutation, useQueryClient } from "@tanstack/react-query";
import { removeTeamMember, updateTeamMemberRole } from "../../../lib/api/adminTeam.api";
import { queryKeys } from "../../../lib/queryKeys";
import type { TeamMemberDto } from "../adminTeam.types";

/** Changes a staff member's role. Mutate with their id and the new role. */
export function useChangeTeamMemberRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: TeamMemberDto["role"] }) =>
      updateTeamMemberRole(userId, role),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.team.members }),
  });
}

/** Takes someone off the team. Mutate with their id. */
export function useRemoveTeamMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => removeTeamMember(userId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.team.members }),
  });
}
