import { describe, expect, it } from "vitest";
import { mergeChanges } from "./adminSessions.changes";
import type { SessionChange } from "./adminSessions.types";

const change = (
  contentType: SessionChange["contentType"],
  contentId: string,
  mark: string,
): SessionChange => ({ contentType, contentId, snapshot: { mark } });

const step = change("PATHWAY_STEP", "step-1", "saved step");
const resource = change("RESOURCE", "res-1", "saved resource");

describe("mergeChanges", () => {
  it("keeps the saved changes alongside a new one", () => {
    expect(mergeChanges([step], [resource])).toEqual([step, resource]);
  });

  it("replaces the saved change to the same model", () => {
    const edited = change("PATHWAY_STEP", "step-1", "edited step");

    expect(mergeChanges([step, resource], [edited])).toEqual([edited, resource]);
  });

  it("treats the same id under another content type as another model", () => {
    const other = change("RESOURCE", "step-1", "resource");

    expect(mergeChanges([step], [other])).toEqual([step, other]);
  });

  it("drops the changes that were taken back", () => {
    expect(mergeChanges([step, resource], [], [step])).toEqual([resource]);
  });
});
