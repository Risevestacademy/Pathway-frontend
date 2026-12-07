import type {
  CreateOpportunityInput,
  OpportunityRecord,
  OpportunityType,
  UpdateOpportunityInput,
} from "./adminOpportunities.types";

/** The listing's fields as the inputs hold them. */
export interface OpportunityForm {
  title: string;
  /** Empty until one is picked on a new listing. */
  type: OpportunityType | "";
  organisation: string;
  isPrivateOrg: boolean;
  location: string;
  description: string;
  /** One per line. */
  responsibilities: string;
  /** One per line: who can apply. */
  audience: string;
  pay: string;
  duration: string;
  /** yyyy-mm-dd, as a date input holds it. */
  startDate: string;
  /** yyyy-mm-dd. Empty when rolling. */
  deadline: string;
  /** "No deadline (rolling)". Never together with a deadline. */
  rolling: boolean;
  applyUrl: string;
  careerIds: string[];
}

export type OpportunityFormField = keyof OpportunityForm;
export type OpportunityFormErrors = Partial<Record<OpportunityFormField, string>>;

/** The fields in the order they appear on the page, for focusing the first error. */
export const FORM_FIELD_ORDER: OpportunityFormField[] = [
  "title",
  "type",
  "organisation",
  "isPrivateOrg",
  "location",
  "description",
  "responsibilities",
  "audience",
  "pay",
  "duration",
  "startDate",
  "deadline",
  "rolling",
  "applyUrl",
  "careerIds",
];

export const EMPTY_FORM: OpportunityForm = {
  title: "",
  type: "",
  organisation: "",
  isPrivateOrg: false,
  location: "",
  description: "",
  responsibilities: "",
  audience: "",
  pay: "",
  duration: "",
  startDate: "",
  deadline: "",
  rolling: false,
  applyUrl: "",
  careerIds: [],
};

/** What the admin list returns, so what every record has. */
const LIST_FIELDS: OpportunityFormField[] = [
  "title",
  "type",
  "organisation",
  "location",
  "deadline",
  "rolling",
];

/** The form fields a record has real values for. The rest start blank. */
export function knownFields(record: OpportunityRecord | undefined): Set<OpportunityFormField> {
  if (!record || record.source === "admin") return new Set(FORM_FIELD_ORDER);
  if (record.source === "public") {
    return new Set(FORM_FIELD_ORDER.filter((f) => f !== "isPrivateOrg"));
  }
  return new Set(LIST_FIELDS);
}

export const lines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

const pad = (n: number) => String(n).padStart(2, "0");

/** An ISO time as the local date a date input shows, e.g. "2026-12-31". */
export function toDateInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * A date input's value as an ISO time. A deadline is the end of that day where
 * the editor is, so a listing stays open on the day it closes; a start date is
 * the start of the day.
 */
export function fromDateInput(value: string, endOfDay = false): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = endOfDay ? new Date(y, m - 1, d, 23, 59, 59) : new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** The form's starting values for a listing. Fields the record doesn't have are blank. */
export function toOpportunityForm(record: OpportunityRecord | undefined): OpportunityForm {
  if (!record) return EMPTY_FORM;
  const { listing } = record;
  const base: OpportunityForm = {
    ...EMPTY_FORM,
    title: listing.title,
    type: listing.type,
    organisation: listing.organisation,
    location: listing.location,
    deadline: listing.deadline ? toDateInput(listing.deadline) : "",
    rolling: !listing.deadline && listing.deadlineUnknown,
  };
  if (record.source === "list") return base;

  const full = record.listing;
  return {
    ...base,
    description: full.description ?? "",
    responsibilities: (full.responsibilities ?? []).join("\n"),
    audience: (full.audience ?? []).join("\n"),
    pay: full.pay ?? "",
    duration: full.duration ?? "",
    startDate: toDateInput(full.startDate),
    applyUrl: full.applyUrl ?? "",
    careerIds: (full.careers ?? []).map((c) => c.id),
    isPrivateOrg: record.source === "admin" ? record.listing.isPrivateOrg : false,
  };
}

export const LIMITS = {
  text: 200,
  description: 5000,
  url: 2048,
  listItem: 500,
  listItems: 50,
  careers: 20,
} as const;

function isWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/**
 * The server's rules, checked before sending. `skip` leaves fields out, e.g.
 * ones that couldn't be loaded and that the editor hasn't touched.
 */
export function validateOpportunity(
  form: OpportunityForm,
  skip: ReadonlySet<OpportunityFormField> = new Set(),
): OpportunityFormErrors {
  const errors: OpportunityFormErrors = {};
  const text = (
    key: "title" | "organisation" | "location" | "description" | "pay" | "duration" | "applyUrl",
    label: string,
    max: number,
    required: boolean,
  ) => {
    if (skip.has(key)) return;
    const length = form[key].trim().length;
    if (required && length === 0) errors[key] = `Add the ${label}.`;
    else if (length > max) {
      errors[key] = `Keep the ${label} to ${max.toLocaleString("en-GB")} characters or fewer.`;
    }
  };
  const list = (key: "responsibilities" | "audience", noun: string) => {
    if (skip.has(key)) return;
    const items = lines(form[key]);
    if (items.length > LIMITS.listItems) {
      errors[key] = `List no more than ${LIMITS.listItems} ${noun}.`;
    } else if (items.some((item) => item.length > LIMITS.listItem)) {
      errors[key] = `Keep each line to ${LIMITS.listItem} characters or fewer.`;
    }
  };

  text("title", "title", LIMITS.text, true);
  if (!skip.has("type") && !form.type) errors.type = "Pick a type.";
  text("organisation", "organisation", LIMITS.text, true);
  text("location", "location", LIMITS.text, true);
  text("description", "description", LIMITS.description, true);
  list("responsibilities", "responsibilities");
  list("audience", "entries");
  text("pay", "pay", LIMITS.text, false);
  text("duration", "duration", LIMITS.text, false);
  text("applyUrl", "apply link", LIMITS.url, true);
  if (!errors.applyUrl && !skip.has("applyUrl") && form.applyUrl.trim() && !isWebUrl(form.applyUrl.trim())) {
    errors.applyUrl = "Enter a full web address starting with https:// or http://.";
  }
  if (!skip.has("deadline") && form.rolling && form.deadline) {
    errors.deadline = "Choose a deadline or “No deadline (rolling)”, not both.";
  }
  if (!skip.has("careerIds") && form.careerIds.length > LIMITS.careers) {
    errors.careerIds = `Link no more than ${LIMITS.careers} careers.`;
  }
  return errors;
}

const orNull = (value: string) => value.trim() || null;

/** The deadline pair. The server needs both to move between a date and rolling. */
function deadlineFields(form: OpportunityForm) {
  return form.rolling
    ? { deadline: null, deadlineUnknown: true }
    : { deadline: fromDateInput(form.deadline, true), deadlineUnknown: false };
}

/** The POST body for a new listing. Optional fields that are blank are left out. */
export function toCreateInput(form: OpportunityForm): CreateOpportunityInput {
  const input: CreateOpportunityInput = {
    title: form.title.trim(),
    type: form.type as OpportunityType,
    organisation: form.organisation.trim(),
    isPrivateOrg: form.isPrivateOrg,
    location: form.location.trim(),
    description: form.description.trim(),
    responsibilities: lines(form.responsibilities),
    audience: lines(form.audience),
    applyUrl: form.applyUrl.trim(),
    careerIds: form.careerIds,
  };
  if (orNull(form.pay)) input.pay = form.pay.trim();
  if (orNull(form.duration)) input.duration = form.duration.trim();
  const startDate = fromDateInput(form.startDate);
  if (startDate) input.startDate = startDate;
  if (form.rolling) input.deadlineUnknown = true;
  else if (form.deadline) input.deadline = fromDateInput(form.deadline, true);
  return input;
}

/** Each group of form fields and the body fields it writes. */
const GROUPS: {
  fields: OpportunityFormField[];
  /** A normalised value, so whitespace-only edits don't count as changes. */
  value: (form: OpportunityForm) => string;
  body: (form: OpportunityForm) => UpdateOpportunityInput;
}[] = [
  { fields: ["title"], value: (f) => f.title.trim(), body: (f) => ({ title: f.title.trim() }) },
  { fields: ["type"], value: (f) => f.type, body: (f) => ({ type: f.type as OpportunityType }) },
  {
    fields: ["organisation"],
    value: (f) => f.organisation.trim(),
    body: (f) => ({ organisation: f.organisation.trim() }),
  },
  {
    fields: ["isPrivateOrg"],
    value: (f) => String(f.isPrivateOrg),
    body: (f) => ({ isPrivateOrg: f.isPrivateOrg }),
  },
  { fields: ["location"], value: (f) => f.location.trim(), body: (f) => ({ location: f.location.trim() }) },
  {
    fields: ["description"],
    value: (f) => f.description.trim(),
    body: (f) => ({ description: f.description.trim() }),
  },
  {
    fields: ["responsibilities"],
    value: (f) => lines(f.responsibilities).join("\n"),
    body: (f) => ({ responsibilities: lines(f.responsibilities) }),
  },
  {
    fields: ["audience"],
    value: (f) => lines(f.audience).join("\n"),
    body: (f) => ({ audience: lines(f.audience) }),
  },
  { fields: ["pay"], value: (f) => f.pay.trim(), body: (f) => ({ pay: orNull(f.pay) }) },
  { fields: ["duration"], value: (f) => f.duration.trim(), body: (f) => ({ duration: orNull(f.duration) }) },
  {
    fields: ["startDate"],
    value: (f) => f.startDate,
    body: (f) => ({ startDate: fromDateInput(f.startDate) }),
  },
  {
    fields: ["deadline", "rolling"],
    value: (f) => (f.rolling ? "rolling" : f.deadline),
    body: deadlineFields,
  },
  { fields: ["applyUrl"], value: (f) => f.applyUrl.trim(), body: (f) => ({ applyUrl: f.applyUrl.trim() }) },
  {
    fields: ["careerIds"],
    value: (f) => [...f.careerIds].sort().join(","),
    body: (f) => ({ careerIds: f.careerIds }),
  },
];

/**
 * The PATCH body: only what changed. A field that was loaded is sent when its
 * value differs from what was loaded. A field that couldn't be loaded is sent
 * only once the editor has touched it, so what's saved is never blanked out.
 */
export function toUpdateInput(
  form: OpportunityForm,
  initial: OpportunityForm,
  known: ReadonlySet<OpportunityFormField>,
  touched: ReadonlySet<OpportunityFormField>,
): UpdateOpportunityInput {
  let body: UpdateOpportunityInput = {};
  for (const group of GROUPS) {
    const isKnown = group.fields.every((f) => known.has(f));
    const changed = isKnown
      ? group.value(form) !== group.value(initial)
      : group.fields.some((f) => touched.has(f));
    if (changed) body = { ...body, ...group.body(form) };
  }
  return body;
}

/** Fields that weren't loaded and haven't been touched: left out of the checks. */
export function untouchedUnknown(
  known: ReadonlySet<OpportunityFormField>,
  touched: ReadonlySet<OpportunityFormField>,
): Set<OpportunityFormField> {
  return new Set(FORM_FIELD_ORDER.filter((f) => !known.has(f) && !touched.has(f)));
}
