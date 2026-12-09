import { describe, expect, it } from "vitest";
import { draftedTasks, toTaskChanges, type TaskEdits } from "./careerTasks";

const fields = {
  title: "Write a test plan",
  goal: "A test plan for a login flow.",
  estimatedWeeks: 1,
  order: 1,
  whatToMake: ["A test plan doc"],
  hints: [],
};

const edits: TaskEdits = {
  "new-3": { ...fields, stepId: "new-2" },
  "task-1": fields,
  "task-2": { deleted: true },
};

/** The fields without `order`, which an existing task keeps. */
const unordered: Partial<typeof fields> = { ...fields };
delete unordered.order;

describe("task changes", () => {
  it("gives a new task its id and step, an update neither, and a delete only the flag", () => {
    expect(toTaskChanges(edits).map((c) => [c.contentType, c.contentId, c.snapshot])).toEqual([
      ["PATHWAY_STEP_TASK", "new-3", { schemaVersion: 1, id: "new-3", stepId: "new-2", ...fields }],
      ["PATHWAY_STEP_TASK", "task-1", { schemaVersion: 1, ...unordered }],
      ["PATHWAY_STEP_TASK", "task-2", { schemaVersion: 1, id: "task-2", deleted: true }],
    ]);
  });

  it("reads a saved draft back", () => {
    expect(draftedTasks(toTaskChanges(edits))).toEqual({ ...edits, "task-1": unordered });
  });
});
