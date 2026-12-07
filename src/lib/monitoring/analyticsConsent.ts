const STORAGE_KEY = "pathway.analytics-consent.v1";

export type AnalyticsConsent = "accepted" | "declined";

// So a choice made in one place (Settings) shows everywhere else (the first-visit notice) at once.
const listeners = new Set<() => void>();

/** Calls `listener` whenever the choice changes in this tab. Returns an unsubscribe. */
export function subscribeAnalyticsConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAnalyticsConsent(): AnalyticsConsent | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "accepted" || value === "declined" ? value : null;
  } catch {
    // Storage is blocked: treat it as no choice yet.
    return null;
  }
}

export function setAnalyticsConsent(consent: AnalyticsConsent): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, consent);
  } catch {
    // Storage is blocked: the choice applies to this visit only.
  }
  listeners.forEach((listener) => listener());
}
