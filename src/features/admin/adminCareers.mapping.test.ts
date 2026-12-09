import { describe, expect, it } from "vitest";
import { toAdminCareerView } from "./adminCareers.mapping";
import type { AdminCareerDetailResponse } from "./adminCareers.types";

const resource = {
  id: "res-1",
  title: "Testing 101",
  description: "Learn the basics.",
  url: "https://example.com/course",
  type: "CERTIFICATION",
  provider: "Example Academy",
  costStatus: "PAID",
  certificationCost: "49.99",
  certificationCurrency: "USD",
  curationRationale: "Gets you started.",
  status: "ACTIVE",
  lastCheckedDate: "2026-11-01T00:00:00.000Z",
  estimatedWeeks: 6,
  outcomes: ["Write test cases"],
};

const step = (id: string, order: number, stageId: string | null) => ({
  id,
  stageId,
  order,
  title: id,
  description: null,
  learningObjective: "Learn.",
  prerequisites: null,
  expectedActivity: "Practise.",
  skills: [],
  resources: [resource],
});

const raw = {
  id: "career-1",
  slug: "qa",
  title: "QA",
  description: "d",
  roleSummary: null,
  exampleActivities: [],
  typicalEducationNote: null,
  certificationsNote: null,
  targetLevels: [],
  status: "DRAFT",
  version: 1,
  publishedAt: null,
  updatedAt: "2026-12-01T00:00:00.000Z",
  field: { id: "f1", name: "Tech", slug: "tech" },
  skills: [],
  outlook: [],
  pathway: {
    id: "path-1",
    title: "Roadmap",
    description: null,
    stages: [
      { id: "stage-2", title: "Build", description: null, order: 2 },
      { id: "stage-1", title: "Basics", description: "Start here", order: 1 },
    ],
    steps: [step("step-2", 2, "stage-2"), step("step-1", 1, "stage-1"), step("loose", 3, null)],
  },
} as unknown as AdminCareerDetailResponse;

describe("toAdminCareerView", () => {
  const view = toAdminCareerView(raw);

  it("takes the stages from the admin read, in order, even for a draft", () => {
    expect(view.roadmap.stages).toEqual([
      { id: "stage-1", title: "Basics", description: "Start here", order: 1 },
      { id: "stage-2", title: "Build", description: null, order: 2 },
    ]);
  });

  it("puts each step in its stage, and leaves an unstaged one without", () => {
    expect(view.roadmap.steps.map((s) => [s.id, s.stageId])).toEqual([
      ["step-1", "stage-1"],
      ["step-2", "stage-2"],
      ["loose", null],
    ]);
  });

  it("keeps every resource field the admin read has", () => {
    expect(view.resources[0].live).toMatchObject({
      description: "Learn the basics.",
      certificationCost: "49.99",
      certificationCurrency: "USD",
      curationRationale: "Gets you started.",
      estimatedWeeks: 6,
      outcomes: ["Write test cases"],
    });
    expect(view.pathway?.steps[0].resources[0]).toMatchObject({
      description: "Learn the basics.",
      certificationCost: "49.99",
      curationRationale: "Gets you started.",
    });
  });

  it("has no roadmap for a career without a pathway", () => {
    const none = toAdminCareerView({ ...raw, pathway: null });

    expect(none.roadmap).toEqual({ pathway: null, stages: [], steps: [] });
  });
});
