import type { ApiCareerDetail } from "../careerDetail/career.types";
import type { CareerPathwayDto, PathwayStepDto } from "../../lib/api/pathways.api";
import type { AdminCareerDetailResponse, AdminCareerView } from "./adminCareers.types";
import type { CareerResource } from "./careerResources";
import type { OutlookRow } from "./careerOutlook";

/**
 * GET /admin/careers/{id} works for a career in any status, but its shape
 * differs a little from the public one (an outlook's source is an object, the
 * pathway carries its steps, text can be null). This turns it into the shapes
 * the editor and the career tables already use.
 */
export function toAdminCareerView(raw: AdminCareerDetailResponse): AdminCareerView {
  const steps: PathwayStepDto[] = (raw.pathway?.steps ?? []).map((step) => ({
    id: step.id,
    title: step.title,
    description: step.description ?? "",
    learningObjective: step.learningObjective,
    prerequisites: step.prerequisites ?? null,
    expectedActivity: step.expectedActivity,
    order: step.order,
    skills: step.skills.map(({ id, name }) => ({ id, name })),
    // Withdrawn resources are not shown to learners, so the editor starts without them too.
    resources: step.resources
      .filter((resource) => resource.status !== "WITHDRAWN")
      .map((resource) => ({
        id: resource.id,
        title: resource.title,
        description: null,
        url: resource.url,
        type: resource.type as PathwayStepDto["resources"][number]["type"],
        provider: resource.provider,
        costStatus: resource.costStatus as PathwayStepDto["resources"][number]["costStatus"],
        certificationCost: null,
        curationRationale: "",
        lastCheckedDate: resource.lastCheckedDate,
        skills: [],
      })),
  }));

  const detail: ApiCareerDetail = {
    id: raw.id,
    slug: raw.slug,
    title: raw.title,
    description: raw.description,
    roleSummary: raw.roleSummary ?? "",
    exampleActivities: raw.exampleActivities,
    typicalEducationNote: raw.typicalEducationNote ?? "",
    certificationsNote: raw.certificationsNote ?? "",
    field: { name: raw.field.name, slug: raw.field.slug },
    targetLevels: raw.targetLevels,
    status: raw.status,
    publishedAt: raw.publishedAt,
    updatedAt: raw.updatedAt,
    skills: raw.skills.map(({ id, name }) => ({ id, name })),
    outlook: raw.outlook.map(({ source, ...outlook }) => ({
      ...outlook,
      source: source?.name ?? "",
      sourceUrl: source?.url ?? null,
    })),
    pathway: raw.pathway
      ? { id: raw.pathway.id, title: raw.pathway.title, stepCount: steps.length }
      : null,
  };

  const pathway: CareerPathwayDto["pathway"] | null = raw.pathway
    ? {
        id: raw.pathway.id,
        careerId: raw.id,
        title: raw.pathway.title,
        description: raw.pathway.description,
        steps,
      }
    : null;

  const snapshot: AdminCareerView["snapshot"] = {
    schemaVersion: 1,
    career: {
      title: raw.title,
      slug: raw.slug,
      description: raw.description,
      roleSummary: raw.roleSummary,
      fieldId: raw.field.id,
      targetLevels: raw.targetLevels,
      exampleActivities: raw.exampleActivities,
      typicalEducationNote: raw.typicalEducationNote,
      certificationsNote: raw.certificationsNote,
    },
    skills: raw.skills.map(({ id, importance }) => ({ skillId: id, importance })),
  };

  // Several figures can share one source.
  const sources = new Map(
    raw.outlook.flatMap(({ source }) => (source ? [[source.id, source] as const] : [])),
  );

  // Steps can share a resource.
  const resources = new Map<string, CareerResource>();
  for (const step of raw.pathway?.steps ?? []) {
    for (const r of step.resources) {
      if (r.status === "WITHDRAWN") continue;
      const known = resources.get(r.id);
      if (known) known.stepIds.push(step.id);
      else resources.set(r.id, { ...(r as Omit<CareerResource, "stepIds">), stepIds: [step.id] });
    }
  }

  return {
    detail,
    pathway,
    version: raw.version,
    snapshot,
    sources: [...sources.values()],
    resources: [...resources.values()],
    outlook: raw.outlook.map((row) => ({
      id: row.id,
      type: row.type as OutlookRow["type"],
      geography: row.geography,
      period: row.period,
      sourceId: row.source?.id ?? null,
      median: row.median,
      percentile25: row.percentile25,
      percentile75: row.percentile75,
      currency: row.currency,
      payPeriod: row.payPeriod,
      grossOrNet: row.grossOrNet,
      experienceLevel: row.experienceLevel,
      baseYear: row.baseYear,
      baseValue: row.baseValue,
      projectedYear: row.projectedYear,
      projectedValue: row.projectedValue,
      growthPercent: row.growthPercent,
      demandLevel: row.demandLevel as OutlookRow["demandLevel"],
    })),
    roadmap: {
      pathway: raw.pathway
        ? {
            id: raw.pathway.id,
            title: raw.pathway.title,
            description: raw.pathway.description ?? null,
          }
        : null,
      stages: [],
      steps: [...(raw.pathway?.steps ?? [])]
        .sort((a, b) => a.order - b.order)
        .map((step) => ({
          id: step.id,
          stageId: null,
          order: step.order,
          title: step.title,
          description: step.description ?? null,
          learningObjective: step.learningObjective,
          prerequisites: step.prerequisites ?? null,
          expectedActivity: step.expectedActivity,
          skillIds: step.skills.map((s) => s.id),
          // Withdrawn ones too: leaving one out of a change would unlink it.
          resourceIds: step.resources.map((r) => r.id),
        })),
    },
  };
}
