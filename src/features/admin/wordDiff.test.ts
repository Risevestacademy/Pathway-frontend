import { describe, expect, it } from "vitest";
import { wordDiff } from "./wordDiff";

const changed = (parts: { text: string; changed: boolean }[]) =>
  parts.filter((p) => p.changed).map((p) => p.text);
const joined = (parts: { text: string }[]) => parts.map((p) => p.text).join("");

describe("wordDiff", () => {
  it("marks only the word that changed, on each side", () => {
    const { before, after } = wordDiff("Kept the site up.", "Keep the site up.");

    expect(changed(before)).toEqual(["Kept"]);
    expect(changed(after)).toEqual(["Keep"]);
    expect(joined(before)).toBe("Kept the site up.");
    expect(joined(after)).toBe("Keep the site up.");
  });

  it("marks added words without marking anything before", () => {
    const { before, after } = wordDiff("Data analyst", "Senior Data analyst");

    expect(changed(before)).toEqual([]);
    expect(changed(after)).toEqual(["Senior "]);
  });

  it("joins neighbouring changed words into one mark", () => {
    const { before } = wordDiff("runs old slow tests", "runs tests");

    expect(changed(before)).toEqual(["old slow "]);
  });
});
