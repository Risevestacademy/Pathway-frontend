import type {
  CareerResource,
  ResourceSnapshot,
} from "../../features/admin/careerResources";
import { api } from "./axios";

interface StepResources {
  resources: {
    id: string;
    description: string | null;
    certificationCost: string | null;
    curationRationale: string;
  }[];
}

interface ResourceDetail {
  outcomes: string[];
  estimatedWeeks: number | null;
}

interface CareerCertifications {
  requirements: { certifications: { id: string; badgeImageUrl: string | null }[] };
}

/**
 * A resource with every field a change needs. GET /admin/careers/{id} returns
 * only some of them, so the rest come from the learner endpoints, which answer
 * for published careers only. Throws rather than leave a field out, because
 * saving would erase it. Only certifications have a badge to look up.
 */
export async function fetchResourceSnapshot(
  careerId: string,
  pathwayId: string,
  resource: CareerResource,
): Promise<ResourceSnapshot> {
  const id = encodeURIComponent(resource.id);
  try {
    const [step, detail, badge] = await Promise.all([
      api.get<StepResources>(`/pathway-steps/${encodeURIComponent(resource.stepIds[0])}`),
      api.get<ResourceDetail>(`/pathways/${encodeURIComponent(pathwayId)}/resources/${id}`),
      resource.type === "CERTIFICATION"
        ? api
            .get<CareerCertifications>(`/careers/${encodeURIComponent(careerId)}`)
            .then(({ data }) => {
              const found = data.requirements.certifications.find((c) => c.id === resource.id);
              if (!found) throw new Error("The certification’s badge is unknown.");
              return found.badgeImageUrl;
            })
        : null,
    ]);
    const extra = step.data.resources.find((r) => r.id === resource.id);
    if (!extra) throw new Error("The step no longer lists this resource.");

    return {
      schemaVersion: 1,
      title: resource.title,
      description: extra.description,
      url: resource.url,
      type: resource.type,
      provider: resource.provider,
      costStatus: resource.costStatus,
      certificationCost: extra.certificationCost,
      curationRationale: extra.curationRationale,
      lastCheckedDate: resource.lastCheckedDate,
      status: resource.status,
      estimatedWeeks: detail.data.estimatedWeeks,
      badgeImageUrl: badge,
      outcomes: detail.data.outcomes,
    };
  } catch (error) {
    throw new Error(
      "We couldn’t load all of this resource, so it can’t be edited without losing details. Only resources on a published career can be edited for now.",
      { cause: error },
    );
  }
}
