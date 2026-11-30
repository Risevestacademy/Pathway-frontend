import { isAxiosError } from "axios";
import type { UserProfile } from "../../lib/api/users.api";

export const NAME_MAX_LENGTH = 100;

type NameParts = Pick<UserProfile, "firstName" | "lastName" | "fullName">;

export function splitName(profile: NameParts) {
  const firstName = profile.firstName?.trim() ?? "";
  const lastName = profile.lastName?.trim() ?? "";
  if (firstName || lastName) return { firstName, lastName };

  const [first = "", ...rest] = (profile.fullName ?? "").trim().split(/\s+/);
  return { firstName: first, lastName: rest.join(" ") };
}

export function displayName(profile: NameParts & Pick<UserProfile, "email">) {
  const { firstName, lastName } = splitName(profile);
  return profile.fullName?.trim() || [firstName, lastName].filter(Boolean).join(" ") || profile.email;
}

export function validateFirstName(value: string): string | null {
  const name = value.trim();
  if (!name) return "Enter your first name.";
  if (name.length > NAME_MAX_LENGTH) return `First name must be ${NAME_MAX_LENGTH} characters or fewer.`;
  return null;
}

export function validateLastName(value: string): string | null {
  return value.trim().length > NAME_MAX_LENGTH
    ? `Last name must be ${NAME_MAX_LENGTH} characters or fewer.`
    : null;
}

export function progressPercent(completed: number, total: number) {
  return total > 0 ? Math.round(Math.min(completed / total, 1) * 100) : 0;
}

export function stepsLabel(completed: number, total: number) {
  return `${completed} of ${total} ${total === 1 ? "step" : "steps"} complete`;
}

/** Select value meaning "nothing chosen", since the select can't use an empty value. */
export const NOT_SET = "not-set";

export const withNotSet = (options: Array<{ value: string; label: string }>) => [
  { value: NOT_SET, label: "Not set" },
  ...options,
];

/** A select value as the API wants it: null when nothing is chosen. */
export const fromSelect = (value: string): string | null => (value === NOT_SET || value === "" ? null : value);

/** A text input value as the API wants it: trimmed, and null when empty. */
export const fromText = (value: string): string | null => value.trim() || null;

/** The fields of `next` that differ from `saved`, or null when none do. */
export function changedFields<T extends Record<string, unknown>>(saved: T, next: T): Partial<T> | null {
  const changes: Partial<T> = {};
  for (const key of Object.keys(next) as Array<keyof T>) {
    if (JSON.stringify(saved[key] ?? null) !== JSON.stringify(next[key] ?? null)) {
      changes[key] = next[key];
    }
  }
  return Object.keys(changes).length > 0 ? changes : null;
}

/** Why a profile section didn't save, e.g. sectionSaveError(error, "your education"). */
export function sectionSaveError(error: unknown, what: string) {
  if (isAxiosError(error) && error.response?.status === 400) {
    return `We could not save ${what}. Check it and try again.`;
  }
  return `We could not save ${what}. Check your connection and try again.`;
}

export function saveErrorMessage(error: unknown) {
  if (isAxiosError(error) && error.response?.status === 400) {
    return "We could not save that name. Check it and try again.";
  }
  return "We could not save your name. Check your connection and try again.";
}