import { describe, expect, it } from "vitest";
import { careers } from "../../test/fixtures/careers.fixture";
import { DATA, FRONTEND, detailFor } from "../../test/fixtures/careersApi.fixture";
import type { PublicCareerDetailDto, PublicCareerOutlookDto } from "./career.types";
import {
  describeSource,
  formatMoney,
  getCareerInfo,
  groupByGeo,
  toCareer,
} from "./careerDetail.utils";

const publicDetail = (id: string) => detailFor(id) as unknown as PublicCareerDetailDto;

describe("toCareer", () => {
  it("maps the public detail response, taking the id from the request", () => {
    const career = toCareer(publicDetail(FRONTEND), FRONTEND);

    expect(career.id).toBe(FRONTEND);
    expect(career.title).toBe("Frontend Developer");
    expect(career.status).toBe("published");
    expect(career.tags).toEqual(["JavaScript", "Git", "CSS"]);
    expect(career.workActivities).toEqual(["Build components"]);
    expect(career.entryConsiderations).toContainEqual({
      label: "Key skills",
      detail: "JavaScript, Git, CSS",
    });
  });

  it("has a roadmap only when the career has steps", () => {
    const withSteps = toCareer(publicDetail(FRONTEND), FRONTEND);
    expect(withSteps.roadmapId).toBe(FRONTEND);
    expect(withSteps.roadmapStepCount).toBe(12);

    const withoutSteps = toCareer(publicDetail(DATA), DATA);
    expect(withoutSteps.roadmapId).toBeNull();
    expect(withoutSteps.roadmapStepCount).toBeNull();
  });

  it("reads pay, growth and demand from the projection", () => {
    const stats = toCareer(publicDetail(DATA), DATA).stats;

    expect(stats.find((s) => s.kind === "salary-median")).toMatchObject({ value: 78000, currency: "USD" });
    expect(stats.find((s) => s.kind === "employment-projection")).toMatchObject({ value: 11 });
    expect(stats.find((s) => s.kind === "demand")).toMatchObject({ value: "Medium" });
  });

  describe("outlook figures (FR-02)", () => {
    const row = (overrides: Partial<PublicCareerOutlookDto>): PublicCareerOutlookDto => ({
      id: "o1",
      type: "SALARY",
      geography: "United States",
      sourceId: null,
      period: "2024",
      median: "90000",
      percentile25: "70000",
      percentile75: "110000",
      currency: "USD",
      payPeriod: "year",
      grossOrNet: "gross",
      experienceLevel: null,
      baseYear: null,
      baseValue: null,
      projectedYear: null,
      projectedValue: null,
      growthPercent: null,
      demandLevel: null,
      ...overrides,
    });
    const statsFor = (...rows: PublicCareerOutlookDto[]) =>
      toCareer({ ...publicDetail(DATA), projection: rows }, DATA).stats;

    it("says each figure's meaning", () => {
      const stats = statsFor(row({}));

      expect(stats.find((s) => s.kind === "salary-median")?.meaning).toMatch(/^Median pay: half of workers earn more/);
      expect(stats.find((s) => s.kind === "salary-range")?.meaning).toMatch(/25th to the 75th percentile/);
    });

    it("leaves a missing pay period unspecified instead of calling it a year", () => {
      const median = statsFor(row({ payPeriod: null })).find((s) => s.kind === "salary-median");

      expect(median).toMatchObject({ payPeriod: "unspecified" });
    });

    it("keeps pay with no currency as unavailable instead of dropping it", () => {
      const stats = statsFor(row({ currency: null }));

      expect(stats.find((s) => s.kind === "salary-median")).toMatchObject({ value: null, currency: "" });
      expect(stats.find((s) => s.kind === "salary-range")).toMatchObject({
        low: { value: null },
        high: { value: null },
      });
    });

    it("keeps a demand row with no level as unavailable", () => {
      const demand = statsFor(row({ type: "DEMAND", median: null, currency: null })).find((s) => s.kind === "demand");

      expect(demand).toMatchObject({ value: null, geography: "United States" });
    });

    it("keeps a growth row with no figures as unavailable", () => {
      const projection = statsFor(row({ type: "EMPLOYMENT_GROWTH", median: null, currency: null })).find(
        (s) => s.kind === "employment-projection",
      );

      expect(projection).toMatchObject({ value: null, meaning: "Projected change in jobs" });
    });

    it("names the years a projection runs between", () => {
      const projection = statsFor(
        row({
          type: "EMPLOYMENT_GROWTH",
          baseYear: 2023,
          baseValue: 208,
          projectedYear: 2033,
          projectedValue: 225,
          growthPercent: "8",
        }),
      ).find((s) => s.kind === "employment-projection");

      expect(projection).toMatchObject({
        value: 8,
        years: { base: 2023, projected: 2033 },
        meaning: "Projected change in jobs, 2023–2033",
        seriesUnit: "thousand jobs",
      });
    });

    it("keeps every place's figures, each with its own geography", () => {
      const stats = statsFor(
        row({ type: "DEMAND", geography: "United States", demandLevel: "HIGH" }),
        row({ id: "o2", type: "DEMAND", geography: "Lagos, Nigeria", demandLevel: "LOW" }),
      ).filter((s) => s.kind === "demand");

      expect(stats.map((s) => [s.geography, s.value])).toEqual([
        ["United States", "High"],
        ["Lagos, Nigeria", "Low"],
      ]);
    });
  });

  it("lists the courses and certifications it recommends", () => {
    const dto = publicDetail(FRONTEND);
    const career = toCareer(
      {
        ...dto,
        requirements: {
          courses: [{ id: "c1", title: "The Odin Project", provider: "", url: "", costStatus: "FREE", estimatedWeeks: null, badgeImageUrl: null }],
          certifications: [{ id: "c2", title: "Backend Expert: Level 1", provider: "", url: "", costStatus: "FREE", estimatedWeeks: null, badgeImageUrl: null }],
        },
      },
      FRONTEND,
    );

    expect(career.entryConsiderations).toContainEqual({ label: "Courses", detail: "The Odin Project" });
    expect(career.entryConsiderations).toContainEqual({ label: "Certifications", detail: "Backend Expert: Level 1" });
  });
});

describe("describeSource", () => {
  it("leaves out a missing source instead of showing a stray comma", () => {
    expect(describeSource({ source: "", period: "2025" })).toBe("2025");
    expect(describeSource({ source: "BLS", period: "2024" })).toBe("BLS, 2024");
  });
});

describe("getCareerInfo", () => {
  it("returns published careers", () => {
    expect(getCareerInfo("frontend-developer", careers)?.title).toBe(
      "Frontend Developer",
    );
  });

  it("does not return retired careers", () => {
    expect(getCareerInfo("flash-developer", careers)).toBeNull();
  });
});

describe("groupByGeo", () => {
  it("keeps statistics from different geographies separate", () => {
    const career = getCareerInfo("frontend-developer", careers);
    const grouped = groupByGeo(career?.stats ?? []);

    expect([...grouped.keys()]).toEqual(["United States", "Lagos, Nigeria"]);
    expect(
      grouped
        .get("United States")
        ?.every((stat) => stat.geography === "United States"),
    ).toBe(true);
    expect(
      grouped
        .get("Lagos, Nigeria")
        ?.every((stat) => stat.geography === "Lagos, Nigeria"),
    ).toBe(true);
  });
});

describe("formatMoney", () => {
  it("formats a whole-dollar amount without decimal places", () => {
    expect(formatMoney(92750, "USD")).toBe("$92,750");
  });
});
