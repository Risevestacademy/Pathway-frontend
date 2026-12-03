import { useQuery } from "@tanstack/react-query";
import { fetchCareerComparison } from "@/lib/api/compare.api";
import { retryUnlessClientError } from "@/lib/queryRetry";

/** The backend's comparison of two careers' pay and hiring demand. */
export function useCareerComparison(firstId: string, secondId: string) {
  return useQuery({
    queryKey: ["career-comparison", firstId, secondId],
    queryFn: () => fetchCareerComparison(firstId, secondId),
    staleTime: 5 * 60 * 1000,
    retry: retryUnlessClientError,
  });
}
