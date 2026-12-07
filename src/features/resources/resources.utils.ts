import type {
  PathwayCostStatus,
  PathwayResourceDto,
  PathwayResourceType,
} from "../../lib/api/pathways.api";
import type { ReportItem } from "../feedback/components/ReportIssueDialog";
import type { Resource } from "./resources.types";

export const resourceKindMap: Record<PathwayResourceType, Resource["kind"]> = {
 COURSE: "course",
 CERTIFICATION: "certification",
 ARTICLE: "article",
 VIDEO: "video",
 BOOK: "book",
};

export function getResources(
  resourceIds: string[],
  resources: Resource[],
) {
  const resourcesById = new Map(resources.map((resource) => [resource.id, resource]));
  return resourceIds.flatMap((resourceId) => {
    const resource = resourcesById.get(resourceId);
    return resource ? [resource] : [];
  });
}

/**
 * The free/paid/unknown label. Only a course says "Course: free", which sets course access
 * apart from a certification's exam cost; an article or video is just "Free" or "Paid".
 */
export function costLabelFor(type: PathwayResourceType, costStatus: PathwayCostStatus): string {
  if (costStatus === "UNKNOWN") return "Cost unknown";
  const cost = costStatus === "FREE" ? "free" : "paid";
  return type === "COURSE" ? `Course: ${cost}` : cost.charAt(0).toUpperCase() + cost.slice(1);
}

/**
 * "Certification exam: $150", or "Certification exam: 150.00 (currency unspecified)"
 * when the backend gives no currency. Undefined when there's no exam cost.
 */
export function certificationLabelFor(
  cost: string | null | undefined,
  currency: string | null | undefined,
): string | undefined {
  if (!cost) return undefined;
  const amount = Number(cost);
  if (Number.isFinite(amount) && currency && /^[A-Z]{3}$/.test(currency)) {
    try {
      const money = new Intl.NumberFormat("en", {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
        maximumFractionDigits: 2,
      }).format(amount);
      return `Certification exam: ${money}`;
    } catch {
      // An unknown code falls through to the plain amount.
    }
  }
  return `Certification exam: ${cost} (currency unspecified)`;
}

/** What a report about this resource files against. The API reports a certification as CERTIFICATION. */
export function reportItemFor(resource: Pick<Resource, "id" | "kind">): ReportItem {
  return { type: resource.kind === "certification" ? "CERTIFICATION" : "RESOURCE", id: resource.id };
}

export function mapPathwayResource(resource: PathwayResourceDto): Resource {
  return {
    id: resource.id,
    title: resource.title,
    provider: resource.provider,
    kind: resourceKindMap[resource.type],
    url: resource.url,
    costLabel: costLabelFor(resource.type, resource.costStatus),
    certificationLabel: certificationLabelFor(
      resource.certificationCost,
      resource.certificationCurrency,
    ),
    rationale: resource.curationRationale?.trim() || null,
    lastChecked: resource.lastCheckedDate ?? null,
  };
}
