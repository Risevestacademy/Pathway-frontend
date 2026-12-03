import { describe, expect, it } from "vitest";
import { deadlineLabel, formatDate } from "./opportunities.util";

describe("formatDate", () => {
  it("formats a date", () => {
    expect(formatDate("2026-11-20T23:59:00.000Z")).toMatch(/Nov (20|21), 2026/);
  });

  it("gives nothing for a missing or unreadable date, never 1970 or Invalid Date", () => {
    expect(formatDate(null)).toBeNull();
    expect(formatDate(undefined)).toBeNull();
    expect(formatDate("")).toBeNull();
    expect(formatDate("not a date")).toBeNull();
  });
});

describe("deadlineLabel", () => {
  it("names the deadline", () => {
    expect(deadlineLabel("2026-12-15T12:00:00.000Z")).toBe("Applications close Dec 15, 2026");
    expect(deadlineLabel("2026-10-15T12:00:00.000Z", true)).toBe("Applications closed Oct 15, 2026");
  });

  it("says when the deadline isn't announced (PRD FR-12)", () => {
    expect(deadlineLabel(null)).toBe("Deadline not announced");
    expect(deadlineLabel(undefined)).toBe("Deadline not announced");
  });
});
