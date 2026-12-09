import type { SessionChange, SessionContentType } from "./adminSessions.types";
import { isTempId } from "./careerRoadmap";

/** A row a draft adds or changes (its whole state), or deletes. */
export type Edit<T> = T | { deleted: true };

export const isDeleted = <T extends object>(edit: Edit<T>): edit is { deleted: true } =>
  "deleted" in edit;

/** One change per drafted row, keyed by the row's id or temp id. */
export function toEditChanges<T extends object>(
  contentType: SessionContentType,
  edits: Record<string, Edit<T>>,
): SessionChange[] {
  return Object.entries(edits).map(([contentId, edit]) => ({
    contentType,
    contentId,
    snapshot: {
      schemaVersion: 1,
      ...((isTempId(contentId) || isDeleted(edit)) && { id: contentId }),
      ...edit,
    },
  }));
}

/** Reads a saved draft's changes of one type back into edits. */
export function draftedEdits<T extends object>(
  contentType: SessionContentType,
  changes: SessionChange[],
): Record<string, Edit<T>> {
  return Object.fromEntries(
    changes
      .filter((c) => c.contentType === contentType)
      .map(({ contentId, snapshot }) => {
        if (snapshot.deleted) return [contentId, { deleted: true as const }];
        const fields = { ...snapshot };
        delete fields.schemaVersion;
        delete fields.id;
        return [contentId, fields as unknown as T];
      }),
  );
}
