import { describe, expect, it } from "vitest";
import { draftedOutlook, emptyOutlook, forType, toOutlookChanges } from "./careerOutlook";

const salary = { ...emptyOutlook(), geography: "Lagos, Nigeria", period: "2025", median: "100" };

describe("outlook changes", () => {
  it("gives a new row its id and career, an update neither, and a delete only the flag", () => {
    const changes = toOutlookChanges({
      "new-1": { ...salary, careerId: "career-1" },
      "out-1": salary,
      "out-2": { deleted: true },
    });

    expect(changes.map((c) => [c.contentType, c.contentId, c.snapshot])).toEqual([
      ["OUTLOOK", "new-1", { schemaVersion: 1, id: "new-1", careerId: "career-1", ...salary }],
      ["OUTLOOK", "out-1", { schemaVersion: 1, ...salary }],
      ["OUTLOOK", "out-2", { schemaVersion: 1, id: "out-2", deleted: true }],
    ]);
    expect(draftedOutlook(changes)["out-1"]).toEqual(salary);
  });

  it("drops the figures that don’t belong to a row’s type", () => {
    const demand = forType({ ...salary, type: "DEMAND", demandLevel: "HIGH" });

    expect(demand.median).toBeNull();
    expect(demand.demandLevel).toBe("HIGH");
    expect(demand.geography).toBe("Lagos, Nigeria");
  });
});
