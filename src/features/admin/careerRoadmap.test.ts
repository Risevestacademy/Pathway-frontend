import { describe, expect, it } from "vitest";
import {
  applyRoadmapChanges,
  moveSaved,
  nextTempId,
  restoreDeleted,
  toRoadmapChanges,
  type Roadmap,
  type RoadmapStep,
} from "./careerRoadmap";

const step = (id: string, order: number, patch: Partial<RoadmapStep> = {}): RoadmapStep => ({
  id,
  order,
  stageId: "stage-a",
  title: id,
  description: null,
  learningObjective: "Learn.",
  prerequisites: null,
  expectedActivity: "Do.",
  skillIds: [],
  resourceIds: ["res-1"],
  ...patch,
});

const live: Roadmap = {
  pathway: { id: "path-1", title: "QA pathway", description: null },
  stages: [
    { id: "stage-a", title: "Foundations", description: null, order: 1 },
    { id: "stage-b", title: "Automation", description: null, order: 2 },
  ],
  steps: [step("s1", 1), step("s2", 2)],
};

const empty: Roadmap = { pathway: null, stages: [], steps: [] };
const changes = (next: Roadmap, from = live) => toRoadmapChanges("career-1", from, next);

describe("toRoadmapChanges", () => {
  it("sends nothing when nothing changed", () => {
    expect(changes(live)).toEqual([]);
  });

  it("creates a pathway, stage and step with temp ids that point at their parents", () => {
    const next: Roadmap = {
      pathway: { id: "new-1", title: "QA pathway", description: null },
      stages: [{ id: "new-2", title: "Foundations", description: null, order: 1 }],
      steps: [step("new-3", 1, { stageId: "new-2", resourceIds: [] })],
    };

    expect(changes(next, empty)).toMatchObject([
      {
        contentType: "PATHWAY",
        contentId: "new-1",
        snapshot: { id: "new-1", careerId: "career-1", title: "QA pathway" },
      },
      {
        contentType: "PATHWAY_STAGE",
        contentId: "new-2",
        snapshot: { id: "new-2", pathwayId: "new-1", order: 1 },
      },
      {
        contentType: "PATHWAY_STEP",
        contentId: "new-3",
        snapshot: { id: "new-3", pathwayId: "new-1", stageId: "new-2", order: 1 },
      },
    ]);
  });

  it("updates a step with its whole state and its live order, without an id", () => {
    const next = { ...live, steps: [step("s1", 1, { title: "Basics" }), live.steps[1]] };

    expect(changes(next)).toEqual([
      {
        contentType: "PATHWAY_STEP",
        contentId: "s1",
        snapshot: {
          schemaVersion: 1,
          title: "Basics",
          description: null,
          learningObjective: "Learn.",
          prerequisites: null,
          expectedActivity: "Do.",
          stageId: "stage-a",
          order: 1,
          skillIds: [],
          resourceIds: ["res-1"],
        },
      },
    ]);
  });

  it("deletes with only the id and a flag", () => {
    expect(changes({ ...live, steps: [live.steps[0]] })).toEqual([
      {
        contentType: "PATHWAY_STEP",
        contentId: "s2",
        snapshot: { schemaVersion: 1, id: "s2", deleted: true },
      },
    ]);
  });

  it("reorders through the pathway, never through the steps or stages", () => {
    const next = {
      ...live,
      stages: [live.stages[1], live.stages[0]],
      steps: [live.steps[1], live.steps[0]],
    };

    expect(changes(next)).toEqual([
      {
        contentType: "PATHWAY",
        contentId: "path-1",
        snapshot: {
          schemaVersion: 1,
          title: "QA pathway",
          description: null,
          stageOrder: ["stage-b", "stage-a"],
          stepOrder: ["s2", "s1"],
        },
      },
    ]);
  });

  it("keeps a deleted step in the new order, which must list every live one", () => {
    const three = { ...live, steps: [...live.steps, step("s3", 3)] };
    const next = { ...three, steps: [three.steps[2], three.steps[0]] };

    expect(changes(next, three)[0].snapshot.stepOrder).toEqual(["s3", "s1", "s2"]);
  });
});

describe("applyRoadmapChanges", () => {
  it("rebuilds a draft from what was saved", () => {
    const next: Roadmap = {
      ...live,
      stages: [
        live.stages[1],
        live.stages[0],
        { id: "new-1", title: "Extra", description: null, order: 3 },
      ],
      steps: [
        live.steps[1],
        step("new-2", 3, { stageId: "new-1" }),
      ],
    };

    expect(applyRoadmapChanges(live, changes(next))).toEqual(next);
  });
});

describe("moveSaved", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "new-1" }];

  it("swaps two saved items", () => {
    expect(moveSaved(items, "a", "b").map((i) => i.id)).toEqual(["b", "a", "new-1"]);
  });

  it("leaves new items at the end, since a reorder can only list live ones", () => {
    expect(moveSaved(items, "b", "new-1")).toBe(items);
  });
});

describe("nextTempId", () => {
  it("is one past the highest used by any content in the session", () => {
    expect(nextTempId(["path-1", "new-2", "new-7"])).toBe("new-8");
    expect(nextTempId([])).toBe("new-1");
  });
});

describe("restoreDeleted", () => {
  it("puts a deleted step back where it was", () => {
    const next = { ...live, steps: [live.steps[1]] };

    expect(restoreDeleted(live, next, "s1")).toEqual(live);
  });

  it("puts a deleted stage back", () => {
    const next = { ...live, stages: [live.stages[0]] };

    expect(restoreDeleted(live, next, "stage-b")).toEqual(live);
  });

  it("leaves the roadmap alone when nothing by that id was deleted", () => {
    expect(restoreDeleted(live, live, "s1")).toBe(live);
  });
});
