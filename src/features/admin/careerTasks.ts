import type { SessionChange } from "./adminSessions.types";
import { draftedEdits, toEditChanges, type Edit } from "./keyedEdits";

export interface TaskFields {
  title: string;
  goal: string;
  estimatedWeeks: number | null;
  /** Position within its step, from 1. */
  order: number;
  whatToMake: string[];
  hints: string[];
  /** Only on a new task: the step it belongs to. */
  stepId?: string;
}

export type TaskEdit = Edit<TaskFields>;

/** The tasks a draft adds, changes or deletes, by id. */
export type TaskEdits = Record<string, TaskEdit>;

export const toTaskChanges = (edits: TaskEdits) => toEditChanges("PATHWAY_STEP_TASK", edits);

export const draftedTasks = (changes: SessionChange[]): TaskEdits =>
  draftedEdits<TaskFields>("PATHWAY_STEP_TASK", changes);
