import { useQuery } from "@tanstack/react-query";
import { fetchPathwayProgress } from "../../../lib/api/pathwayProgress.api";
import { fetchPathwayOrNull, type CareerPathwayDto } from "../../../lib/api/pathways.api";
import { queryKeys } from "../../../lib/queryKeys";
import { useCareer } from "../../careerDetail/hooks/useCareer";
import { useCareerProgress, useProgressUserId } from "../../progress/hooks/useCareerProgress";
import type { CareerProgress } from "../../progress/progress.types";

const ROADMAP_STALE_MS = 15 * 60 * 1000;
// Short, so a change made on the other client shows up on the next visit.
const PROGRESS_STALE_MS = 30 * 1000;

export type CareerPathwayData =
  | { kind: "loading" }
  | { kind: "error" }
  /** The career has no roadmap yet, or isn't available. */
  | { kind: "unavailable" }
  | {
      kind: "ready";
      careerTitle: string;
      pathway: CareerPathwayDto["pathway"];
      progress: CareerProgress;
    };

/** Everything the pages of one career's pathway share: its name, its roadmap, and the person's progress. */
export function useCareerPathwayData(careerId: string): {
  data: CareerPathwayData;
  retry: () => void;
} {
  const careerQuery = useCareer(careerId);
  const pathwayQuery = useQuery({
    queryKey: queryKeys.pathway(careerId),
    queryFn: () => fetchPathwayOrNull(careerId),
    staleTime: ROADMAP_STALE_MS,
    refetchOnWindowFocus: false,
  });
  const { progress, retry: retryProgress } = useCareerProgress(careerId);
  const { userId } = useProgressUserId();

  // The active pathway's next step comes with its progress. A saved one that isn't
  // active needs its own progress read for the server's suggestion.
  const inactivePathwayId =
    progress.kind === "inactive" && pathwayQuery.data ? pathwayQuery.data.id : null;
  const nextStepQuery = useQuery({
    queryKey: queryKeys.progress.pathway(userId ?? "", inactivePathwayId ?? ""),
    queryFn: () => fetchPathwayProgress(inactivePathwayId as string),
    enabled: userId !== null && inactivePathwayId !== null,
    staleTime: PROGRESS_STALE_MS,
  });

  const retry = () => {
    void careerQuery.refetch();
    void pathwayQuery.refetch();
    retryProgress();
    if (inactivePathwayId) void nextStepQuery.refetch();
  };

  // Without their progress the roadmap would wrongly read as not started.
  if (pathwayQuery.isError || progress.kind === "error") {
    return { data: { kind: "error" }, retry };
  }
  if (
    pathwayQuery.isPending ||
    progress.kind === "loading" ||
    (inactivePathwayId !== null && nextStepQuery.isPending)
  ) {
    return { data: { kind: "loading" }, retry };
  }
  if (!pathwayQuery.data) {
    return { data: { kind: "unavailable" }, retry };
  }

  // If the read failed, the overview falls back to the step after those completed.
  const withNextStep: CareerProgress =
    progress.kind === "inactive" && nextStepQuery.data
      ? { ...progress, nextStepId: nextStepQuery.data.nextStep?.id ?? null }
      : progress;

  return {
    data: {
      kind: "ready",
      careerTitle: careerQuery.data?.title ?? pathwayQuery.data.title,
      pathway: pathwayQuery.data,
      progress: withNextStep,
    },
    retry,
  };
}
