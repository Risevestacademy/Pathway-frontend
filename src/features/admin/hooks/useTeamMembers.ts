import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchAllTeamMembers } from "../../../lib/api/adminTeam.api";
import { useAuthStore } from "../../../lib/stores/authStore";
import { sessionToMember } from "../adminInvites.types";
import { toTeamMember } from "../adminTeam.types";
import { queryKeys } from "../../../lib/queryKeys";
import { useCurrentMember } from "./useCurrentMember";

/**
 * The Members list. Admins get every staff member from the server. Anyone else
 * can't read the team, so they see only themselves and nothing is requested.
 */
export function useTeamMembers(enabled = true) {
  const user = useAuthStore((s) => s.user);
  const { fullName } = useCurrentMember();
  const current = useMemo(
    () => (user ? sessionToMember(user, fullName) : null),
    [user, fullName],
  );
  const staff = useQuery({
    queryKey: queryKeys.admin.team.members,
    queryFn: async () => (await fetchAllTeamMembers()).map(toTeamMember),
    enabled,
    staleTime: 60 * 1000,
  });

  return {
    members: enabled ? (staff.data ?? []) : current ? [current] : [],
    isLoading: enabled && staff.isPending,
    failed: enabled && staff.isError,
    refetch: staff.refetch,
  };
}
