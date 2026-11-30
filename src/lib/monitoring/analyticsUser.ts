import { analytics } from "./events";

interface AuthSnapshot {
  user: { id: string } | null;
}

/**
 * Keeps analytics tied to whoever is signed in: identify on sign-in, sign-up or a
 * restored session, and reset when they sign out or the session expires.
 */
export function syncAnalyticsUser(state: AuthSnapshot, prev: AuthSnapshot) {
  const userId = state.user?.id ?? null;
  if (userId === (prev.user?.id ?? null)) return;

  if (userId) {
    analytics.identify(userId);
  } else {
    analytics.logout();
  }
}
