/**
 * A career's resources and sources as edit sessions change them: one RESOURCE
 * or SOURCE revision per changed row, saved with the career's draft.
 *
 * A new resource is sent under a temporary "new-<n>" id, as the API docs
 * describe. Sources can only be updated.
 *
 * A snapshot field left out keeps its live value. GET /admin/careers/{id} doesn't
 * return every resource field, so the ones it can't show stay out of a snapshot
 * until someone types a value for them.
 */
import { isValidUrl } from "./admin.editor.validation";
import type { AdminCareerDetailResponse } from "./adminCareers.types";
import type {
  DraftWarning,
  SessionChange,
  SessionContentType,
} from "./adminSessions.types";
import type { CareerPathwayDto } from "../../lib/api/pathways.api";
import { isTempId } from "./careerRoadmap";

export type ResourceKind = "COURSE" | "CERTIFICATION" | "ARTICLE" | "VIDEO" | "BOOK";
export type ResourceCostStatus = "FREE" | "PAID" | "UNKNOWN";
export type ResourceStatus = "ACTIVE" | "WITHDRAWN";

export const RESOURCE_KIND_LABEL: Record<ResourceKind, string> = {
  COURSE: "Course",
  CERTIFICATION: "Certification",
  ARTICLE: "Article",
  VIDEO: "Video",
  BOOK: "Book",
};

export const COST_STATUS_LABEL: Record<ResourceCostStatus, string> = {
  FREE: "Free",
  PAID: "Paid",
  UNKNOWN: "Unknown",
};

export const RESOURCE_STATUS_LABEL: Record<ResourceStatus, string> = {
  ACTIVE: "Active",
  WITHDRAWN: "Withdrawn",
};

/** A RESOURCE revision's snapshot. `undefined` means "not known here, keep the live value". */
export interface ResourceSnapshot {
  schemaVersion: 1;
  title: string;
  url: string;
  type: ResourceKind;
  provider: string;
  costStatus: ResourceCostStatus;
  status: ResourceStatus;
  /** An ISO date-time. */
  lastCheckedDate: string;
  /** Required by the server to submit. */
  curationRationale?: string;
  description?: string | null;
  /** A decimal string, e.g. "49.99". */
  certificationCost?: string | null;
  /** A three-letter ISO 4217 code; required with a certification cost. */
  certificationCurrency?: string | null;
  estimatedWeeks?: number | null;
  outcomes?: string[];
}

export interface CareerResource {
  id: string;
  /** The roadmap steps that link to it. */
  stepTitles: string[];
  live: ResourceSnapshot;
}

/** A SOURCE revision's snapshot. */
export interface SourceSnapshot {
  schemaVersion: 1;
  name: string;
  url: string | null;
  /** An ISO date-time. */
  lastCheckedAt: string | null;
}

export interface CareerSource {
  id: string;
  /** What the career's outlook figures use it for, e.g. "Salary, Nigeria". */
  usedFor: string[];
  live: SourceSnapshot;
}

/** What the form for a new resource starts from. */
export function emptyResource(): ResourceSnapshot {
  return {
    schemaVersion: 1,
    title: "",
    url: "",
    type: "COURSE",
    provider: "",
    costStatus: "FREE",
    status: "ACTIVE",
    lastCheckedDate: "",
    curationRationale: "",
    description: null,
    certificationCost: null,
    certificationCurrency: null,
    estimatedWeeks: null,
    outcomes: [],
  };
}

/** Every resource the career's steps link to, withdrawn ones included, each once. */
export function listCareerResources(raw: AdminCareerDetailResponse): CareerResource[] {
  const byId = new Map<string, CareerResource>();
  const steps = [...(raw.pathway?.steps ?? [])].sort((a, b) => a.order - b.order);
  for (const step of steps) {
    for (const r of step.resources) {
      const found = byId.get(r.id);
      if (found) {
        if (!found.stepTitles.includes(step.title)) found.stepTitles.push(step.title);
        continue;
      }
      byId.set(r.id, {
        id: r.id,
        stepTitles: [step.title],
        live: {
          schemaVersion: 1,
          title: r.title,
          url: r.url,
          type: r.type as ResourceKind,
          provider: r.provider,
          costStatus: r.costStatus as ResourceCostStatus,
          status: r.status === "WITHDRAWN" ? "WITHDRAWN" : "ACTIVE",
          lastCheckedDate: r.lastCheckedDate,
        },
      });
    }
  }
  return [...byId.values()];
}

/**
 * Adds the fields the public pathway shows and the admin read leaves out. The
 * public pathway only exists for a published career and leaves out withdrawn
 * resources, so those keep their gaps.
 */
export function withPublicDetails(
  resources: CareerResource[],
  pathway: CareerPathwayDto["pathway"] | null | undefined,
): CareerResource[] {
  if (!pathway) return resources;
  const extra = new Map(pathway.steps.flatMap((s) => s.resources.map((r) => [r.id, r] as const)));
  return resources.map((resource) => {
    const found = extra.get(resource.id);
    if (!found) return resource;
    return {
      ...resource,
      live: {
        ...resource.live,
        description: found.description,
        certificationCost: found.certificationCost,
        certificationCurrency: found.certificationCurrency,
        curationRationale: found.curationRationale,
      },
    };
  });
}

const OUTLOOK_USE: Record<string, string> = {
  SALARY: "Salary",
  EMPLOYMENT_GROWTH: "Job growth",
  DEMAND: "Demand",
};

/** The sources behind the career's outlook figures, each once. */
export function listCareerSources(raw: AdminCareerDetailResponse): CareerSource[] {
  const byId = new Map<string, CareerSource>();
  for (const o of raw.outlook) {
    if (!o.source) continue;
    const use = [OUTLOOK_USE[o.type] ?? o.type, o.geography].filter(Boolean).join(", ");
    const found = byId.get(o.source.id);
    if (found) {
      if (!found.usedFor.includes(use)) found.usedFor.push(use);
      continue;
    }
    byId.set(o.source.id, {
      id: o.source.id,
      usedFor: [use],
      live: {
        schemaVersion: 1,
        name: o.source.name,
        url: o.source.url,
        lastCheckedAt: o.source.lastCheckedAt,
      },
    });
  }
  return [...byId.values()];
}

/** JSON with keys sorted and undefined left out, so key order doesn't matter. */
function stable(value: unknown): string {
  return JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

export function sameSnapshot(a: object, b: object): boolean {
  return stable(a) === stable(b);
}

/** The changes to save for edited resources and sources. */
export function toContentChanges(
  resources: Record<string, ResourceSnapshot>,
  sources: Record<string, SourceSnapshot>,
): SessionChange[] {
  const change = (contentType: SessionContentType) => ([contentId, snapshot]: [string, object]) => ({
    contentType,
    contentId,
    // A new row's snapshot must carry the same temporary id as the change.
    snapshot: { ...snapshot, ...(isTempId(contentId) && { id: contentId }) } as Record<
      string,
      unknown
    >,
  });
  return [
    ...Object.entries(resources).map(change("RESOURCE")),
    ...Object.entries(sources).map(change("SOURCE")),
  ];
}

// ─── Dates ───────────────────────────────────────────────────────────

/** "2026-03-01T10:00:00.000Z" -> "2026-03-01", as a date input holds it. */
export function toDateInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

/** Today as a date input holds it. */
export function todayInput(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** A date input's value, kept as it was when the day hasn't changed. */
function fromDateInput(value: string, current: string | null | undefined): string {
  return toDateInput(current) === value && current ? current : `${value}T00:00:00.000Z`;
}

function dateProblem(value: string, today: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
    return "Enter a date, like 2026-12-01.";
  }
  return value > today ? "The date can’t be in the future." : undefined;
}

// ─── Resource form ───────────────────────────────────────────────────

export interface ResourceFormValues {
  title: string;
  provider: string;
  url: string;
  type: ResourceKind;
  costStatus: ResourceCostStatus;
  status: ResourceStatus;
  certificationCost: string;
  certificationCurrency: string;
  curationRationale: string;
  /** YYYY-MM-DD. */
  lastChecked: string;
  description: string;
  estimatedWeeks: string;
  /** One per line. */
  outcomes: string;
}

export type ResourceFormErrors = Partial<Record<keyof ResourceFormValues, string>>;

export function toResourceForm(s: ResourceSnapshot): ResourceFormValues {
  return {
    title: s.title,
    provider: s.provider,
    url: s.url,
    type: s.type,
    costStatus: s.costStatus,
    status: s.status,
    certificationCost: s.certificationCost ?? "",
    certificationCurrency: s.certificationCurrency ?? "",
    curationRationale: s.curationRationale ?? "",
    lastChecked: toDateInput(s.lastCheckedDate),
    description: s.description ?? "",
    estimatedWeeks: s.estimatedWeeks == null ? "" : String(s.estimatedWeeks),
    outcomes: (s.outcomes ?? []).join("\n"),
  };
}

const MAX_WEEKS = 520;

/** The server's rules for a resource, plus a few that keep the dates honest. */
export function validateResourceForm(
  values: ResourceFormValues,
  current: ResourceSnapshot,
  today = todayInput(),
): ResourceFormErrors {
  const errors: ResourceFormErrors = {};
  const cost = values.certificationCost.trim();
  const currency = values.certificationCurrency.trim();
  const url = values.url.trim();

  if (!values.title.trim()) errors.title = "Add the title.";
  if (!values.provider.trim()) errors.provider = "Add who provides it, e.g. Coursera.";
  if (!url) errors.url = "Add the link.";
  else if (!isValidUrl(url)) errors.url = "Enter a full link starting with https://";
  if (!values.curationRationale.trim()) {
    errors.curationRationale = "Say why this resource belongs on the roadmap.";
  }

  if (!values.lastChecked) errors.lastChecked = "Add the date you last checked the link.";
  else {
    errors.lastChecked = dateProblem(values.lastChecked, today);
    if (
      !errors.lastChecked &&
      url !== current.url &&
      values.lastChecked === toDateInput(current.lastCheckedDate)
    ) {
      errors.lastChecked = "You changed the link. Enter the date you checked the new one.";
    }
    if (!errors.lastChecked) delete errors.lastChecked;
  }

  if (cost && !/^\d+(\.\d+)?$/.test(cost)) {
    errors.certificationCost = "Enter the cost as a number, like 49.99.";
  }
  if (cost && !currency) {
    errors.certificationCurrency = "Add the currency for the certification cost, like USD.";
  } else if (currency && !/^[A-Za-z]{3}$/.test(currency)) {
    errors.certificationCurrency = "Use a three-letter currency code, like USD or NGN.";
  }

  const weeks = values.estimatedWeeks.trim();
  if (weeks && (!/^\d+$/.test(weeks) || Number(weeks) > MAX_WEEKS)) {
    errors.estimatedWeeks = `Enter a whole number of weeks, up to ${MAX_WEEKS}.`;
  }
  return errors;
}

/**
 * The snapshot for a valid form. A blank optional field the editor couldn't see
 * stays out, so the live value is kept; one it could see is cleared.
 */
export function toResourceSnapshot(
  values: ResourceFormValues,
  current: ResourceSnapshot,
): ResourceSnapshot {
  /** The typed value; else null to clear a value that could be seen, or undefined to keep one that couldn't. */
  const optional = <T>(key: keyof ResourceSnapshot, value: string, parse: (v: string) => T) =>
    value.trim() ? parse(value.trim()) : current[key] === undefined ? undefined : null;

  const outcomes = values.outcomes
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    schemaVersion: 1,
    title: values.title.trim(),
    url: values.url.trim(),
    type: values.type,
    provider: values.provider.trim(),
    costStatus: values.costStatus,
    status: values.status,
    lastCheckedDate: fromDateInput(values.lastChecked, current.lastCheckedDate),
    curationRationale: values.curationRationale.trim(),
    description: optional("description", values.description, String),
    certificationCost: optional("certificationCost", values.certificationCost, String),
    certificationCurrency: optional("certificationCurrency", values.certificationCurrency, (v) =>
      v.toUpperCase(),
    ),
    estimatedWeeks: optional("estimatedWeeks", values.estimatedWeeks, Number),
    outcomes: outcomes.length || current.outcomes !== undefined ? outcomes : undefined,
  };
}

// ─── Source form ─────────────────────────────────────────────────────

export interface SourceFormValues {
  name: string;
  url: string;
  /** YYYY-MM-DD, or empty when it has never been checked. */
  lastChecked: string;
}

export type SourceFormErrors = Partial<Record<keyof SourceFormValues, string>>;

export function toSourceForm(s: SourceSnapshot): SourceFormValues {
  return { name: s.name, url: s.url ?? "", lastChecked: toDateInput(s.lastCheckedAt) };
}

export function validateSourceForm(
  values: SourceFormValues,
  current: SourceSnapshot,
  today = todayInput(),
): SourceFormErrors {
  const errors: SourceFormErrors = {};
  const url = values.url.trim();
  if (!values.name.trim()) errors.name = "Add the source’s name.";
  if (url && !isValidUrl(url)) errors.url = "Enter a full link starting with https://";
  if (values.lastChecked) {
    const problem = dateProblem(values.lastChecked, today);
    if (problem) errors.lastChecked = problem;
    else if (
      url &&
      url !== (current.url ?? "") &&
      values.lastChecked === toDateInput(current.lastCheckedAt)
    ) {
      errors.lastChecked = "You changed the link. Enter the date you checked the new one.";
    }
  }
  return errors;
}

export function toSourceSnapshot(values: SourceFormValues, current: SourceSnapshot): SourceSnapshot {
  return {
    schemaVersion: 1,
    name: values.name.trim(),
    url: values.url.trim() || null,
    lastCheckedAt: values.lastChecked
      ? fromDateInput(values.lastChecked, current.lastCheckedAt)
      : null,
  };
}

// ─── Server problems ─────────────────────────────────────────────────

const FIELD_LABEL: Record<string, string> = {
  title: "Title",
  url: "Link",
  type: "Type",
  provider: "Provider",
  costStatus: "Cost",
  certificationCost: "Certification cost",
  certificationCurrency: "Certification currency",
  curationRationale: "Why this resource",
  lastCheckedDate: "Link last checked",
  lastCheckedAt: "Link last checked",
  status: "Status",
  estimatedWeeks: "Estimated weeks",
  badgeImageUrl: "Badge image",
  outcomes: "Outcomes",
  description: "Description",
  name: "Name",
};

const CAMEL_FIELDS = Object.keys(FIELD_LABEL).filter((f) => /[A-Z]/.test(f));

/** "certificationCurrency: required when certificationCost is set" -> readable words. */
export function describeProblem(problem: string): string {
  const match = /^(\w+): (.*)$/.exec(problem);
  if (!match || !FIELD_LABEL[match[1]]) return problem;
  let rest = match[2];
  for (const field of CAMEL_FIELDS) {
    rest = rest.replaceAll(field, FIELD_LABEL[field].toLowerCase());
  }
  return `${FIELD_LABEL[match[1]]} ${rest.startsWith("required") ? "is " : ""}${rest}.`;
}

/** Names a changed model for a message, e.g. a resource's title. */
export type NameOf = (contentType: SessionContentType, contentId: string) => string | undefined;

/** A save's warnings, one line each, named after what they are about. */
export function describeWarnings(warnings: DraftWarning[], nameOf: NameOf): string[] {
  return warnings.flatMap(({ contentType, contentId, problems }) => {
    const name = nameOf(contentType, contentId);
    return problems.map((p) => `${name ? `${name}: ` : ""}${describeProblem(p)}`);
  });
}

interface ProblemDetail {
  contentType?: SessionContentType;
  contentId?: string;
  problems?: unknown;
  message?: unknown;
  entityTitle?: unknown;
}

/**
 * What a refused submit lists: VALIDATION_FAILED names each change's problems
 * and PLAN_BLOCKED each blocker. Anything else lists nothing.
 */
export function describeRefusal(details: unknown, nameOf: NameOf): string[] {
  if (!details || typeof details !== "object") return [];
  const { problems, blockers } = details as { problems?: unknown; blockers?: unknown };
  const name = (d: ProblemDetail) =>
    (d.contentType && d.contentId && nameOf(d.contentType, d.contentId)) ||
    (typeof d.entityTitle === "string" ? d.entityTitle : undefined);

  if (Array.isArray(problems)) {
    return describeWarnings(
      (problems as ProblemDetail[]).map((d) => ({
        contentType: d.contentType ?? "CAREER",
        contentId: d.contentId ?? "",
        problems: Array.isArray(d.problems) ? d.problems.map(String) : [],
      })),
      (type, id) => name({ contentType: type, contentId: id }),
    );
  }
  if (Array.isArray(blockers)) {
    return (blockers as ProblemDetail[])
      .filter((b) => typeof b.message === "string")
      .map((b) => `${name(b) ? `${name(b)}: ` : ""}${String(b.message)}`);
  }
  return [];
}
