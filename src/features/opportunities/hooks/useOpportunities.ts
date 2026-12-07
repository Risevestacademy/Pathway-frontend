import { useQuery, keepPreviousData } from "@tanstack/react-query";
import type { FetchOpportunitiesParams } from "../opportunities.type";
import { queryKeys } from "@/lib/queryKeys";
import { fetchOpportunities } from "@/lib/api/opportunities.api";

export function useOpportunities(
  params: FetchOpportunitiesParams,
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: queryKeys.opportunities.list(params),
    queryFn: () => fetchOpportunities(params),
    staleTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
    enabled: options.enabled,
  });
}
