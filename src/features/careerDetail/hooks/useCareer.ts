import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchCareer } from "../../../lib/api/careers.api";
import type { PublicCareerDetailDto } from "../career.types";
import { toCareer } from "../careerDetail.utils";
import { queryKeys } from "../../../lib/queryKeys";
import { useCareers } from "../../catalog/hooks/useCareers";
import type { Career } from "../../../types/career.types";

export function useCareer(careerId: string) {
  // The career's own read has no slug, which picks its icon; the catalogue's list does.
  const slug = useCareers({}).data?.find((career) => career.id === careerId)?.slug;
  const select = useCallback(
    (data: PublicCareerDetailDto): Career => ({ ...toCareer(data, careerId), slug }),
    [careerId, slug],
  );
  return useQuery({
    queryKey: queryKeys.careers.detail(careerId),
    queryFn: () => fetchCareer(careerId),
    select,
    staleTime: 15 * 60 * 1000,
  });
}
