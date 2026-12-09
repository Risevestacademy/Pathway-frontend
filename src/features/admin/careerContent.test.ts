import { describe, expect, it } from "vitest";
import type { AdminCareerDetailResponse } from "./adminCareers.types";
import {
  describeProblem,
  describeRefusal,
  listCareerResources,
  listCareerSources,
  sameSnapshot,
  toResourceForm,
  toResourceSnapshot,
  toSourceForm,
  toSourceSnapshot,
  validateResourceForm,
  validateSourceForm,
  type ResourceSnapshot,
  type SourceSnapshot,
} from "./careerContent";

const live: ResourceSnapshot = {
  schemaVersion: 1,
  title: "Intro to SQL",
  url: "https://example.com/sql",
  type: "COURSE",
  provider: "Example",
  costStatus: "FREE",
  status: "ACTIVE",
  lastCheckedDate: "2025-01-10T09:30:00.000Z",
};

const known: ResourceSnapshot = {
  ...live,
  curationRationale: "Covers the basics.",
  description: "Learn SELECT.",
  certificationCost: null,
  certificationCurrency: null,
};

const TODAY = "2025-06-30";

describe("validateResourceForm", () => {
  it("accepts the live values once a reason is given", () => {
    expect(validateResourceForm(toResourceForm(known), known, TODAY)).toEqual({});
  });

  it("asks why the resource belongs", () => {
    expect(validateResourceForm(toResourceForm(live), live, TODAY).curationRationale).toBe(
      "Say why this resource belongs on the roadmap.",
    );
  });

  it("needs a currency with a certification cost", () => {
    const values = { ...toResourceForm(known), certificationCost: "49.99" };
    expect(validateResourceForm(values, known, TODAY).certificationCurrency).toMatch(
      /Add the currency/,
    );
  });

  it("needs a three-letter currency code", () => {
    const values = { ...toResourceForm(known), certificationCost: "49", certificationCurrency: "US" };
    expect(validateResourceForm(values, known, TODAY).certificationCurrency).toMatch(
      /three-letter/,
    );
  });

  it("refuses a cost that isn't a number", () => {
    const values = { ...toResourceForm(known), certificationCost: "about 50" };
    expect(validateResourceForm(values, known, TODAY).certificationCost).toBeTruthy();
  });

  it("refuses a link that isn't http or https", () => {
    const values = { ...toResourceForm(known), url: "example.com" };
    expect(validateResourceForm(values, known, TODAY).url).toMatch(/https:\/\//);
  });

  it("asks for a new checked date when the link changes", () => {
    const values = { ...toResourceForm(known), url: "https://example.com/new" };
    expect(validateResourceForm(values, known, TODAY).lastChecked).toMatch(/changed the link/);
    expect(
      validateResourceForm({ ...values, lastChecked: "2025-06-01" }, known, TODAY),
    ).toEqual({});
  });

  it("refuses a checked date in the future", () => {
    const values = { ...toResourceForm(known), lastChecked: "2025-07-01" };
    expect(validateResourceForm(values, known, TODAY).lastChecked).toMatch(/future/);
  });

  it("wants whole weeks", () => {
    const values = { ...toResourceForm(known), estimatedWeeks: "2.5" };
    expect(validateResourceForm(values, known, TODAY).estimatedWeeks).toMatch(/whole number/);
  });
});

describe("toResourceSnapshot", () => {
  it("leaves out blank fields it couldn't see, so the live values are kept", () => {
    const snapshot = toResourceSnapshot(
      { ...toResourceForm(live), curationRationale: "Covers the basics." },
      live,
    );

    expect(snapshot).toEqual({ ...live, curationRationale: "Covers the basics." });
    expect("estimatedWeeks" in snapshot && snapshot.estimatedWeeks !== undefined).toBe(false);
  });

  it("clears a field it could see", () => {
    const snapshot = toResourceSnapshot({ ...toResourceForm(known), description: " " }, known);
    expect(snapshot.description).toBeNull();
  });

  it("keeps the exact checked time when the day is unchanged, and uppercases the currency", () => {
    const snapshot = toResourceSnapshot(
      { ...toResourceForm(known), certificationCost: "49.99", certificationCurrency: "usd" },
      known,
    );
    expect(snapshot.lastCheckedDate).toBe(live.lastCheckedDate);
    expect(snapshot.certificationCost).toBe("49.99");
    expect(snapshot.certificationCurrency).toBe("USD");
  });

  it("writes a new checked day at midnight UTC", () => {
    const snapshot = toResourceSnapshot({ ...toResourceForm(known), lastChecked: "2025-06-01" }, known);
    expect(snapshot.lastCheckedDate).toBe("2025-06-01T00:00:00.000Z");
  });

  it("is the same snapshot as the live one when nothing changed", () => {
    expect(sameSnapshot(toResourceSnapshot(toResourceForm(known), known), known)).toBe(true);
  });

  it("splits outcomes by line", () => {
    const snapshot = toResourceSnapshot(
      { ...toResourceForm(known), outcomes: "Write queries\n\n Join tables " },
      known,
    );
    expect(snapshot.outcomes).toEqual(["Write queries", "Join tables"]);
  });
});

describe("sources", () => {
  const source: SourceSnapshot = {
    schemaVersion: 1,
    name: "NBS",
    url: "https://nbs.example",
    lastCheckedAt: "2025-02-01T00:00:00.000Z",
  };

  it("needs a name and a proper link", () => {
    expect(
      validateSourceForm({ name: " ", url: "nbs", lastChecked: "" }, source, TODAY),
    ).toEqual({
      name: "Add the source’s name.",
      url: "Enter a full link starting with https://",
    });
  });

  it("stores an empty link and date as null", () => {
    expect(toSourceSnapshot({ name: "NBS", url: "", lastChecked: "" }, source)).toEqual({
      schemaVersion: 1,
      name: "NBS",
      url: null,
      lastCheckedAt: null,
    });
  });

  it("keeps the live values when nothing changed", () => {
    expect(toSourceSnapshot(toSourceForm(source), source)).toEqual(source);
  });
});

const raw = {
  outlook: [
    {
      type: "SALARY",
      geography: "Nigeria",
      source: { id: "src-1", name: "NBS", url: null, lastCheckedAt: null },
    },
    {
      type: "DEMAND",
      geography: "Nigeria",
      source: { id: "src-1", name: "NBS", url: null, lastCheckedAt: null },
    },
    { type: "DEMAND", geography: "Global", source: null },
  ],
  pathway: {
    steps: [
      {
        order: 2,
        title: "Queries",
        resources: [{ ...live, id: "res-1", status: "ACTIVE" }],
      },
      {
        order: 1,
        title: "Basics",
        resources: [
          { ...live, id: "res-1", status: "ACTIVE" },
          { ...live, id: "res-2", title: "Old video", status: "WITHDRAWN" },
        ],
      },
    ],
  },
} as unknown as AdminCareerDetailResponse;

describe("listing a career's resources and sources", () => {
  it("lists each resource once, withdrawn ones too, with the steps that use it", () => {
    const resources = listCareerResources(raw);

    expect(resources.map((r) => [r.id, r.stepTitles, r.live.status])).toEqual([
      ["res-1", ["Basics", "Queries"], "ACTIVE"],
      ["res-2", ["Basics"], "WITHDRAWN"],
    ]);
  });

  it("keeps the fields the admin read has, so nothing is blank to start with", () => {
    const [first] = listCareerResources({
      pathway: {
        steps: [
          {
            order: 1,
            title: "Basics",
            resources: [
              {
                ...live,
                id: "res-1",
                status: "ACTIVE",
                curationRationale: "Why",
                description: "About it",
                certificationCost: "10.00",
                certificationCurrency: "USD",
                estimatedWeeks: 3,
                outcomes: ["One"],
              },
            ],
          },
        ],
      },
    } as unknown as AdminCareerDetailResponse);

    expect(first.live).toMatchObject({
      curationRationale: "Why",
      description: "About it",
      certificationCost: "10.00",
      certificationCurrency: "USD",
      estimatedWeeks: 3,
      outcomes: ["One"],
    });
  });

  it("lists each source once with what it's used for", () => {
    expect(listCareerSources(raw)).toEqual([
      {
        id: "src-1",
        usedFor: ["Salary, Nigeria", "Demand, Nigeria"],
        live: { schemaVersion: 1, name: "NBS", url: null, lastCheckedAt: null },
      },
    ]);
  });
});

describe("server problems", () => {
  it("reads a field problem in plain words", () => {
    expect(describeProblem("certificationCurrency: required when certificationCost is set")).toBe(
      "Certification currency is required when certification cost is set.",
    );
    expect(describeProblem("something else")).toBe("something else");
  });

  it("names the resource a refused submit is about", () => {
    const details = {
      problems: [
        {
          contentType: "RESOURCE",
          contentId: "res-1",
          problems: ["curationRationale: required"],
        },
      ],
    };

    expect(describeRefusal(details, () => "Intro to SQL")).toEqual([
      "Intro to SQL: Why this resource is required.",
    ]);
  });

  it("lists blockers", () => {
    const details = {
      blockers: [{ contentType: "RESOURCE", contentId: "res-9", message: "Resource not found" }],
    };

    expect(describeRefusal(details, () => undefined)).toEqual(["Resource not found"]);
  });
});
