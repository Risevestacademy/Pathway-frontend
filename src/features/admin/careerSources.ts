import type { SessionChange } from "./adminSessions.types";

/** A source behind a career's figures, as the career's detail returns it. */
export interface CareerSource {
  id: string;
  name: string;
  url: string | null;
  lastCheckedAt: string | null;
}

export function toSourceChange({ id, name, url, lastCheckedAt }: CareerSource): SessionChange {
  return {
    contentType: "SOURCE",
    contentId: id,
    snapshot: { schemaVersion: 1, name, url, lastCheckedAt },
  };
}

export function sameSource(a: CareerSource, b: CareerSource) {
  return a.name === b.name && a.url === b.url && a.lastCheckedAt === b.lastCheckedAt;
}

/** The live sources with any drafted changes on top. */
export function withDraftedSources(
  live: CareerSource[],
  drafted: SessionChange[],
): CareerSource[] {
  return live.map((source) => {
    const change = drafted.find((c) => c.contentType === "SOURCE" && c.contentId === source.id);
    if (!change) return source;
    const { name, url, lastCheckedAt } = change.snapshot as unknown as CareerSource;
    return { id: source.id, name, url, lastCheckedAt };
  });
}
