import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchCareerHistory } from "../../../lib/api/adminCareers.api";
import { queryKeys } from "../../../lib/queryKeys";

/**
 * A career's published versions, newest first. `data` is every page loaded so
 * far. Reviewers and above only, so pass `enabled` false for anyone else.
 */
export function useCareerHistory(careerId: string | undefined, enabled = true) {
  return useInfiniteQuery({
    queryKey: queryKeys.admin.careers.history(careerId ?? ""),
    queryFn: ({ pageParam }) => fetchCareerHistory(careerId ?? "", { cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: ({ pages }) => pages.flatMap((page) => page.versions),
    enabled: enabled && Boolean(careerId),
  });
}
