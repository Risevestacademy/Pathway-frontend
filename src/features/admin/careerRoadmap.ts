import type { SessionChange, SessionContentType } from "./adminSessions.types";

export interface Pathway {
  id: string;
  title: string;
  description: string | null;
}

export interface Stage {
  id: string;
  title: string;
  description: string | null;
  /** Position as the server has it; the array order is what's on screen. */
  order: number;
}

export interface RoadmapStep {
  id: string;
  /** Null for a step in no stage. */
  stageId: string | null;
  order: number;
  title: string;
  description: string | null;
  learningObjective: string;
  prerequisites: string | null;
  expectedActivity: string;
  /** The whole set: leaving one out unlinks it. */
  skillIds: string[];
  resourceIds: string[];
}

/** A career's roadmap, with stages and steps in the order learners see them. */
export interface Roadmap {
  pathway: Pathway | null;
  stages: Stage[];
  steps: RoadmapStep[];
}

export const isTempId = (id: string) => id.startsWith("new-");

/** Temp ids are shared by every content type in a session. */
export function nextTempId(used: string[]): string {
  const numbers = used.filter(isTempId).map((id) => Number(id.slice(4)));
  return `new-${Math.max(0, ...numbers) + 1}`;
}

export const nextOrder = (items: { order: number }[]) =>
  Math.max(0, ...items.map((item) => item.order)) + 1;

/**
 * Swaps two items. Only saved ones can be reordered: a reorder must list exactly
 * the live ids, so new items stay at the end.
 */
export function moveSaved<T extends { id: string }>(items: T[], id: string, otherId: string): T[] {
  const from = items.findIndex((i) => i.id === id);
  const to = items.findIndex((i) => i.id === otherId);
  if (from < 0 || to < 0 || isTempId(id) || isTempId(otherId)) return items;
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

const stageFields = ({ title, description }: Stage) => ({ title, description });

const stepFields = (step: RoadmapStep) => ({
  title: step.title,
  description: step.description,
  learningObjective: step.learningObjective,
  prerequisites: step.prerequisites,
  expectedActivity: step.expectedActivity,
  stageId: step.stageId,
  skillIds: step.skillIds,
  resourceIds: step.resourceIds,
});

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const change = (
  contentType: SessionContentType,
  contentId: string,
  snapshot: Record<string, unknown>,
): SessionChange => ({ contentType, contentId, snapshot: { schemaVersion: 1, ...snapshot } });

/** The live ids in their new order, or undefined when the order is unchanged. */
function reordered(live: { id: string }[], next: { id: string }[]): string[] | undefined {
  const liveIds = live.map((i) => i.id);
  const kept = next.map((i) => i.id).filter((id) => liveIds.includes(id));
  const unchanged = liveIds.filter((id) => kept.includes(id));
  if (same(kept, unchanged)) return undefined;
  // Deleted ones are still live when the order is checked, so they're listed last.
  return [...kept, ...liveIds.filter((id) => !kept.includes(id))];
}

/** Creates, updates and deletes for one level of the roadmap. */
function itemChanges<T extends Stage | RoadmapStep>(
  contentType: SessionContentType,
  live: T[],
  next: T[],
  fields: (item: T) => Record<string, unknown>,
  pathwayId: string,
): SessionChange[] {
  const edits = next.flatMap((item) => {
    if (isTempId(item.id)) {
      return [
        change(contentType, item.id, {
          id: item.id,
          pathwayId,
          order: item.order,
          ...fields(item),
        }),
      ];
    }
    const before = live.find((i) => i.id === item.id);
    if (!before || same(fields(before), fields(item))) return [];
    // The live order: only the pathway may change it.
    return [change(contentType, item.id, { ...fields(item), order: before.order })];
  });
  const deletes = live
    .filter((item) => !next.some((i) => i.id === item.id))
    .map((item) => change(contentType, item.id, { id: item.id, deleted: true }));
  return [...edits, ...deletes];
}

/** What a session must carry to turn the live roadmap into `next`. */
export function toRoadmapChanges(
  careerId: string,
  live: Roadmap,
  next: Roadmap,
): SessionChange[] {
  const { pathway } = next;
  if (!pathway) return [];

  const stageOrder = reordered(live.stages, next.stages);
  const stepOrder = reordered(live.steps, next.steps);
  const details = { title: pathway.title, description: pathway.description };
  let own: SessionChange[] = [];
  if (isTempId(pathway.id)) {
    own = [change("PATHWAY", pathway.id, { id: pathway.id, careerId, ...details })];
  } else if (!same(live.pathway, pathway) || stageOrder || stepOrder) {
    own = [
      change("PATHWAY", pathway.id, {
        ...details,
        ...(stageOrder && { stageOrder }),
        ...(stepOrder && { stepOrder }),
      }),
    ];
  }

  return [
    ...own,
    ...itemChanges("PATHWAY_STAGE", live.stages, next.stages, stageFields, pathway.id),
    ...itemChanges("PATHWAY_STEP", live.steps, next.steps, stepFields, pathway.id),
  ];
}

function applyItems<T extends { id: string }>(
  live: T[],
  changes: SessionChange[],
  order: string[] | undefined,
  read: (id: string, snapshot: Record<string, unknown>, before?: T) => T,
): T[] {
  let items = [...live];
  for (const { contentId, snapshot } of changes) {
    if (snapshot.deleted) {
      items = items.filter((i) => i.id !== contentId);
      continue;
    }
    const before = items.find((i) => i.id === contentId);
    const item = read(contentId, snapshot, before);
    items = before ? items.map((i) => (i.id === contentId ? item : i)) : [...items, item];
  }
  if (!order) return items;
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return [...items].sort((a, b) => rank(a.id) - rank(b.id));
}

/** The live roadmap with a saved draft's changes on top, to resume editing. */
export function applyRoadmapChanges(live: Roadmap, changes: SessionChange[]): Roadmap {
  const of = (type: SessionContentType) => changes.filter((c) => c.contentType === type);
  const own = of("PATHWAY")[0];
  const saved = own?.snapshot as
    | { title: string; description: string | null; stageOrder?: string[]; stepOrder?: string[] }
    | undefined;

  return {
    pathway: own
      ? { id: own.contentId, title: saved!.title, description: saved!.description }
      : live.pathway,
    stages: applyItems(live.stages, of("PATHWAY_STAGE"), saved?.stageOrder, (id, s, before) => ({
      id,
      ...stageFields(s as unknown as Stage),
      order: before?.order ?? (s.order as number),
    })),
    steps: applyItems(live.steps, of("PATHWAY_STEP"), saved?.stepOrder, (id, s, before) => ({
      id,
      order: before?.order ?? (s.order as number),
      ...stepFields(s as unknown as RoadmapStep),
    })),
  };
}

/** `next` with the live item `id` back in its old place, if it had been deleted. */
function restored<T extends { id: string }>(live: T[], next: T[], id: string): T[] {
  const from = live.findIndex((i) => i.id === id);
  if (from < 0 || next.some((i) => i.id === id)) return next;
  const later = live.slice(from + 1).map((i) => i.id);
  const at = next.findIndex((i) => later.includes(i.id) || isTempId(i.id));
  const items = [...next];
  items.splice(at < 0 ? items.length : at, 0, live[from]);
  return items;
}

/** Takes back the deletion of a stage or step. */
export function restoreDeleted(live: Roadmap, next: Roadmap, id: string): Roadmap {
  const stages = restored(live.stages, next.stages, id);
  const steps = restored(live.steps, next.steps, id);
  if (stages === next.stages && steps === next.steps) return next;
  return { ...next, stages, steps };
}
