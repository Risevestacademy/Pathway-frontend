import { useQuery } from "@tanstack/react-query";
import { fetchPathwayById } from "../../../lib/api/pathways.api";
import { queryKeys } from "../../../lib/queryKeys";
import type { Roadmap } from "../careerRoadmap";

/**
 * The live roadmap with its stages. GET /admin/careers/{id} has no stages, so
 * they come from the pathway read, which answers for published and retired
 * careers. `roadmap` stays undefined when they can't be read: editing without
 * them would take every step out of its stage.
 */
export function useLiveRoadmap(base: Roadmap | undefined) {
  const pathwayId = base?.pathway?.id;
  const query = useQuery({
    queryKey: queryKeys.admin.careers.stages(pathwayId ?? ""),
    queryFn: () => fetchPathwayById(pathwayId ?? ""),
    enabled: Boolean(pathwayId),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
    // The editor waits on this, and works without it apart from the Roadmap tab.
    retry: false,
  });

  if (!base || !pathwayId) return { roadmap: base, isPending: false };
  if (!query.data) return { roadmap: undefined, isPending: query.isPending };

  const stages = [...query.data.stages].sort((a, b) => a.order - b.order);
  const stageOf = new Map(
    stages.flatMap((stage) => stage.steps.map((step) => [step.id, stage.id] as const)),
  );
  const roadmap: Roadmap = {
    ...base,
    stages: stages.map(({ id, title, description, order }) => ({
      id,
      title,
      description: description || null,
      order,
    })),
    steps: base.steps.map((step) => ({ ...step, stageId: stageOf.get(step.id) ?? null })),
  };
  return { roadmap, isPending: false };
}
