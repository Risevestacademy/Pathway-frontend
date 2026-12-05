import type { SessionChange } from "./adminSessions.types";

type ModelRef = Pick<SessionChange, "contentType" | "contentId">;

const keyOf = ({ contentType, contentId }: ModelRef) => `${contentType}:${contentId}`;

/**
 * The full set of changes to save. A save replaces the whole draft, so it must
 * carry what is already saved as well as the new edits. `drop` takes saved
 * changes back out.
 */
export function mergeChanges(
  saved: SessionChange[],
  edits: SessionChange[],
  drop: ModelRef[] = [],
): SessionChange[] {
  const merged = new Map<string, SessionChange>();
  for (const { contentType, contentId, snapshot } of [...saved, ...edits]) {
    const change = { contentType, contentId, snapshot };
    merged.set(keyOf(change), change);
  }
  for (const ref of drop) merged.delete(keyOf(ref));
  return [...merged.values()];
}
