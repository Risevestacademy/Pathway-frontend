import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyNote, metaLine, statusPill, typeLabel, typePlural } from "./openings.utils";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-03T10:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("statusPill", () => {
  it("counts down a listing the backend marks as closing soon", () => {
    expect(statusPill("CLOSING_SOON", "2026-12-08T10:00:00Z")).toEqual({ tone: "closing", label: "Closes in 5 days" });
    expect(statusPill("CLOSING_SOON", "2026-12-04T09:00:00Z")).toEqual({ tone: "closing", label: "Closes in 1 day" });
  });

  it("shows open and rolling listings as open, and closed ones as closed", () => {
    expect(statusPill("OPEN", "2027-01-20T10:00:00Z").label).toBe("Open");
    expect(statusPill("ROLLING", null).label).toBe("Open");
    expect(statusPill("CLOSED", "2026-11-01T10:00:00Z")).toEqual({ tone: "closed", label: "Closed" });
  });
});

describe("applyNote", () => {
  it("says how long is left when the deadline is close, and the date otherwise", () => {
    expect(applyNote("CLOSING_SOON", "2026-12-08T10:00:00Z")).toBe("Applications close in 5 days");
    expect(applyNote("OPEN", "2027-01-20T10:00:00Z")).toBe("Applications close Jan 20, 2027");
    expect(applyNote("ROLLING", null)).toBe("Deadline not announced");
  });
});

describe("labels", () => {
  it("names graduate programmes the way the design does", () => {
    expect(typeLabel("PROGRAMME")).toBe("Graduate programme");
    expect(typePlural("INTERNSHIP")).toBe("Internships");
  });

  it("joins only the parts a listing has", () => {
    expect(metaLine(["Northwind", "Lagos", null, "6 months"])).toBe("Northwind · Lagos · 6 months");
  });
});
