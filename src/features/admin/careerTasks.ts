import type { SessionChange } from "./adminSessions.types";
import { isTempId } from "./careerRoadmap";
import { draftedEdits, toEditChanges, type Edit } from "./keyedEdits";

export interface TaskFields {
  title: string;
  goal: string;
  estimatedWeeks: number | null;
  /** Position within its step, from 1. Only sent for a new task. */
  order: number;
  whatToMake: string[];
  hints: string[];
  /** Only on a new task: the step it belongs to. */
  stepId?: string;
}

export type TaskEdit = Edit<TaskFields>;

/** The tasks a draft adds, changes or deletes, by id. */
export type TaskEdits = Record<string, TaskEdit>;

/**
 * An existing task is sent without `order`, which keeps its own: the reads don't
 * give it, and the server refuses a changed one.
 */
export const toTaskChanges = (edits: TaskEdits): SessionChange[] =>
  toEditChanges("PATHWAY_STEP_TASK", edits).map((change) => {
    if (isTempId(change.contentId)) return change;
    const snapshot = { ...change.snapshot };
    delete snapshot.order;
    return { ...change, snapshot };
  });

export const draftedTasks = (changes: SessionChange[]): TaskEdits =>
  draftedEdits<TaskFields>("PATHWAY_STEP_TASK", changes);
