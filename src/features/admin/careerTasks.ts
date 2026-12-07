import type { SessionChange } from "./adminSessions.types";
import { isTempId } from "./careerRoadmap";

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

export type TaskEdit = TaskFields | { deleted: true };

/** The tasks a draft adds, changes or deletes, by id. */
export type TaskEdits = Record<string, TaskEdit>;

export const isDeleted = (edit: TaskEdit): edit is { deleted: true } => "deleted" in edit;

export function toTaskChanges(edits: TaskEdits): SessionChange[] {
  return Object.entries(edits).map(([contentId, edit]) => ({
    contentType: "PATHWAY_STEP_TASK",
    contentId,
    snapshot: {
      schemaVersion: 1,
      ...((isTempId(contentId) || isDeleted(edit)) && { id: contentId }),
      ...edit,
    },
  }));
}

export function draftedTasks(changes: SessionChange[]): TaskEdits {
  return Object.fromEntries(
    changes
      .filter((c) => c.contentType === "PATHWAY_STEP_TASK")
      .map(({ contentId, snapshot }) => {
        if (snapshot.deleted) return [contentId, { deleted: true as const }];
        const fields = { ...snapshot };
        delete fields.schemaVersion;
        delete fields.id;
        return [contentId, fields as unknown as TaskFields];
      }),
  );
}
