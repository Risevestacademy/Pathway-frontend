import { describe, expect, it } from "vitest";
import { mockResources } from "../../test/fixtures/resources.fixture";
import { certificationLabelFor, getResources } from "./resources.utils";

describe("getResources", () => {
  it("returns the requested resources in the same order as their ids", () => {
    const result = getResources(["r-fcc-web", "r-mdn-html"], mockResources);

    expect(result.map((resource) => resource.id)).toEqual([
      "r-fcc-web",
      "r-mdn-html",
    ]);
  });

  it("returns an empty list when no resource ids are provided", () => {
    expect(getResources([], mockResources)).toEqual([]);
  });

  it("ignores resource ids that do not exist", () => {
    const result = getResources(
      ["r-mdn-html", "missing-resource", "r-fcc-web"],
      mockResources,
    );

    expect(result.map((resource) => resource.id)).toEqual([
      "r-mdn-html",
      "r-fcc-web",
    ]);
  });

  it("uses the supplied resource collection", () => {
    const customResources = [
      {
        id: "custom-resource",
        title: "Custom resource",
        provider: "Pathway",
        kind: "article" as const,
        url: "https://example.com/custom-resource",
      },
    ];

    expect(getResources(["custom-resource"], customResources)).toEqual(
      customResources,
    );
    expect(getResources(["r-mdn-html"], customResources)).toEqual([]);
  });

  it("includes all resources referenced by the frontend HTML step", () => {
    const result = getResources(
      ["r-mdn-html", "r-fcc-web", "r-a11y-video"],
      mockResources,
    );

    expect(result).toHaveLength(3);
    expect(result.every((resource) => mockResources.includes(resource))).toBe(
      true,
    );
  });
});

describe("certificationLabelFor", () => {
  it("formats the exam cost as money in its currency", () => {
    expect(certificationLabelFor("150.00", "USD")).toBe("Certification exam: $150");
    expect(certificationLabelFor("49.99", "GBP")).toBe("Certification exam: £49.99");
    expect(certificationLabelFor("15000", "NGN")).toBe("Certification exam: ₦15,000");
  });

  it("says when the currency is missing instead of guessing one", () => {
    expect(certificationLabelFor("150.00", null)).toBe("Certification exam: 150.00 (currency unspecified)");
    expect(certificationLabelFor("150.00", "dollars")).toBe("Certification exam: 150.00 (currency unspecified)");
  });

  it("has no label when there is no exam cost", () => {
    expect(certificationLabelFor(null, "USD")).toBeUndefined();
  });
});
