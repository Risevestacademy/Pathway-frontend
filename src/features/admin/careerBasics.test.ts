import { describe, expect, it } from "vitest";
import { toBasicsForm, toCareerSnapshot, validateBasics } from "./careerBasics";
import type { CareerSnapshot } from "./careerBasics";

const snapshot: CareerSnapshot = {
  schemaVersion: 1,
  career: {
    title: "QA Engineer",
    slug: "qa-engineer",
    description: "Makes sure software works.",
    roleSummary: null,
    fieldId: "field-1",
    targetLevels: ["RECENT_GRAD"],
    exampleActivities: ["Write test cases", "Report defects"],
    typicalEducationNote: null,
    certificationsNote: "ISTQB",
  },
  skills: [{ skillId: "s1", importance: "NICE_TO_HAVE" }],
};

describe("career basics", () => {
  it("round trips a snapshot, keeping its skills", () => {
    expect(toCareerSnapshot(toBasicsForm(snapshot.career), snapshot.skills)).toEqual(snapshot);
  });

  it("drops blank activity lines and sends empty notes as null", () => {
    const form = {
      ...toBasicsForm(snapshot.career),
      exampleActivities: " Test \n\n",
      certificationsNote: "  ",
    };

    const { career } = toCareerSnapshot(form, []);

    expect(career.exampleActivities).toEqual(["Test"]);
    expect(career.certificationsNote).toBeNull();
  });

  it("accepts a complete career", () => {
    expect(validateBasics(toBasicsForm(snapshot.career))).toEqual({});
  });

  it("reports what the server would refuse", () => {
    const errors = validateBasics({
      ...toBasicsForm(snapshot.career),
      title: " ",
      slug: "",
      description: "x".repeat(301),
      fieldId: "",
      exampleActivities: Array(21).fill("a").join("\n"),
    });

    expect(Object.keys(errors).sort()).toEqual(
      ["description", "exampleActivities", "fieldId", "slug", "title"],
    );
  });
});
