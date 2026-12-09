import { describe, expect, it } from "vitest";
import {
  EMPTY_FORM,
  fromDateInput,
  knownFields,
  toCreateInput,
  toDateInput,
  toOpportunityForm,
  toUpdateInput,
  untouchedUnknown,
  validateOpportunity,
  type OpportunityForm,
} from "./adminOpportunities.form";
import type { AdminOpportunityListItem, OpportunityRecord } from "./adminOpportunities.types";

const filled: OpportunityForm = {
  ...EMPTY_FORM,
  title: " Backend Intern ",
  type: "INTERNSHIP",
  organisation: "Northwind",
  location: "Lagos",
  description: "Build things.",
  applyUrl: "https://example.com/apply",
};

const item: AdminOpportunityListItem = {
  id: "abc",
  title: "Backend Intern",
  type: "INTERNSHIP",
  organisation: "Northwind",
  location: "Lagos",
  status: "OPEN",
  deadline: fromDateInput("2027-01-31", true),
  deadlineUnknown: false,
  verification: "DRAFT",
  verifier: null,
  verifiedAt: null,
  lastCheckedAt: null,
  createdById: "u1",
  createdAt: "2026-12-01T10:00:00.000Z",
};

describe("dates", () => {
  it("round-trips a date input through ISO", () => {
    expect(toDateInput(fromDateInput("2027-01-31", true))).toBe("2027-01-31");
    expect(toDateInput(fromDateInput("2027-03-01"))).toBe("2027-03-01");
    expect(fromDateInput("")).toBeNull();
  });
});

describe("validateOpportunity", () => {
  it("asks for every required field on an empty form", () => {
    expect(Object.keys(validateOpportunity(EMPTY_FORM)).sort()).toEqual(
      ["applyUrl", "description", "location", "organisation", "title", "type"].sort(),
    );
  });

  it("checks lengths and the apply link", () => {
    const errors = validateOpportunity({
      ...filled,
      title: "x".repeat(201),
      description: "x".repeat(5001),
      applyUrl: "example.com",
      audience: `${"x".repeat(501)}\nok`,
    });
    expect(errors.title).toBe("Keep the title to 200 characters or fewer.");
    expect(errors.description).toBe("Keep the description to 5,000 characters or fewer.");
    expect(errors.applyUrl).toBe("Enter a full web address starting with https:// or http://.");
    expect(errors.audience).toBe("Keep each line to 500 characters or fewer.");
  });

  it("skips fields it is told to", () => {
    const known = knownFields({ source: "list", listing: item });
    const skip = untouchedUnknown(known, new Set());
    expect(validateOpportunity({ ...EMPTY_FORM, ...toOpportunityForm({ source: "list", listing: item }) }, skip)).toEqual({});
  });
});

describe("toCreateInput", () => {
  it("trims, splits lines and leaves blank optional fields out", () => {
    expect(
      toCreateInput({ ...filled, audience: "Students\n\n Graduates ", rolling: true, careerIds: ["c1"] }),
    ).toEqual({
      title: "Backend Intern",
      type: "INTERNSHIP",
      organisation: "Northwind",
      isPrivateOrg: false,
      location: "Lagos",
      description: "Build things.",
      responsibilities: [],
      audience: ["Students", "Graduates"],
      applyUrl: "https://example.com/apply",
      careerIds: ["c1"],
      deadlineUnknown: true,
    });
  });

  it("sends a deadline as the end of that day", () => {
    const input = toCreateInput({ ...filled, deadline: "2027-01-31", pay: " Paid " });
    expect(input.deadline).toBe(fromDateInput("2027-01-31", true));
    expect(input.deadlineUnknown).toBeUndefined();
    expect(input.pay).toBe("Paid");
  });
});

describe("toUpdateInput", () => {
  const record: OpportunityRecord = { source: "list", listing: item };
  const initial = toOpportunityForm(record);
  const known = knownFields(record);

  it("sends nothing when nothing changed", () => {
    expect(toUpdateInput(initial, initial, known, new Set())).toEqual({});
  });

  it("sends loaded fields that changed, and both deadline fields together", () => {
    const form = { ...initial, title: "Senior Intern", rolling: true, deadline: "" };
    expect(toUpdateInput(form, initial, known, new Set(["title", "rolling", "deadline"]))).toEqual({
      title: "Senior Intern",
      deadline: null,
      deadlineUnknown: true,
    });
  });

  it("sends a field that wasn't loaded only once it is touched", () => {
    const form = { ...initial, description: "New words." };
    expect(toUpdateInput(form, initial, known, new Set())).toEqual({});
    expect(toUpdateInput(form, initial, known, new Set(["description"]))).toEqual({
      description: "New words.",
    });
  });

  it("doesn't count whitespace as a change", () => {
    expect(toUpdateInput({ ...initial, title: `${initial.title}  ` }, initial, known, new Set(["title"]))).toEqual({});
  });
});
