import type { SessionChange } from "./adminSessions.types";
import { isTempId } from "./careerRoadmap";

export type ApiResourceType = "COURSE" | "CERTIFICATION" | "ARTICLE" | "VIDEO" | "BOOK";
export type ApiCostStatus = "FREE" | "PAID" | "UNKNOWN";

export const TYPE_LABEL: Record<ApiResourceType, string> = {
  COURSE: "Course",
  CERTIFICATION: "Certification",
  ARTICLE: "Article",
  VIDEO: "Video",
  BOOK: "Book",
};

export const COST_LABEL: Record<ApiCostStatus, string> = {
  FREE: "Free",
  PAID: "Paid",
  UNKNOWN: "Unknown",
};

/** A resource as the career's detail returns it, with the steps that use it. */
export interface CareerResource {
  id: string;
  title: string;
  url: string;
  type: ApiResourceType;
  provider: string;
  costStatus: ApiCostStatus;
  status: "ACTIVE" | "WITHDRAWN";
  lastCheckedDate: string;
  stepIds: string[];
}

/** Everything a RESOURCE change carries. A save replaces the whole resource. */
export interface ResourceSnapshot {
  schemaVersion: 1;
  title: string;
  description: string | null;
  url: string;
  type: ApiResourceType;
  provider: string;
  costStatus: ApiCostStatus;
  certificationCost: string | null;
  curationRationale: string;
  lastCheckedDate: string;
  status: "ACTIVE" | "WITHDRAWN";
  estimatedWeeks: number | null;
  badgeImageUrl: string | null;
  outcomes: string[];
}

/** Drafted resources by id. */
export type ResourceEdits = Record<string, ResourceSnapshot>;

export function emptyResource(): ResourceSnapshot {
  return {
    schemaVersion: 1,
    title: "",
    description: null,
    url: "",
    type: "COURSE",
    provider: "",
    costStatus: "FREE",
    certificationCost: null,
    curationRationale: "",
    // Required by the server; the person adding it has just opened the link.
    lastCheckedDate: new Date().toISOString(),
    status: "ACTIVE",
    estimatedWeeks: null,
    badgeImageUrl: null,
    outcomes: [],
  };
}

export function toResourceChanges(edits: ResourceEdits): SessionChange[] {
  return Object.entries(edits).map(([contentId, snapshot]) => ({
    contentType: "RESOURCE",
    contentId,
    // A new row's snapshot must carry the same temp id as the change.
    snapshot: {
      ...(snapshot as unknown as Record<string, unknown>),
      ...(isTempId(contentId) && { id: contentId }),
    },
  }));
}

export function draftedResources(changes: SessionChange[]): ResourceEdits {
  return Object.fromEntries(
    changes
      .filter((c) => c.contentType === "RESOURCE")
      .map((c) => [c.contentId, c.snapshot as unknown as ResourceSnapshot]),
  );
}
