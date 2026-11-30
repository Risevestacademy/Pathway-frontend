export type ResourceKind =
  | "article"
  | "course"
  | "documentation"
  | "interactive"
  | "video"
  | "book"
  | "certification";

export interface Resource {
  id: string;
  title: string;
  provider: string;
  kind: ResourceKind;
  url: string;
  costLabel?: string;
  certificationLabel?: string;
  /** Why a reviewer chose it for the step, or null when none is recorded. */
  rationale?: string | null;
  /** When its link was last checked, as the API gave it ("2026-09-12"). */
  lastChecked?: string | null;
}
