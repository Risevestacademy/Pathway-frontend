import { analyticsOptions } from "@/lib/monitoring/analyticsConfig";
import type { AnalyticsConsent } from "@/lib/monitoring/analyticsConsent";
import { initAnalytics } from "@/lib/monitoring/events";

/**
 * Starts and stops web analytics from Settings. events.ts can start PostHog but
 * has no way to stop it, so stopping reaches PostHog itself: it's the same
 * module instance initAnalytics loaded, so opting out stops capture straight
 * away, and PostHog remembers the opt-out in this browser.
 */

function projectToken(): string | undefined {
  return import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
}

export async function startAnalytics(): Promise<void> {
  const token = projectToken();
  if (!token) return;
  await initAnalytics(token, analyticsOptions);

  // Started earlier in this visit and then stopped: initAnalytics did nothing,
  // so opt back in. Without the opt-in event, which would be a capture of its own.
  const { default: posthog } = await import("posthog-js");
  if (posthog.__loaded && posthog.has_opted_out_capturing()) {
    posthog.opt_in_capturing({ captureEventName: false });
  }
}

/** Only called when analytics was on, so PostHog is already loaded (or loading). */
export async function stopAnalytics(): Promise<void> {
  if (!projectToken()) return;
  const { default: posthog } = await import("posthog-js");
  if (posthog.__loaded) posthog.opt_out_capturing();
}

/**
 * Whether usage analytics is on. This browser's choice decides when there is
 * one (AnalyticsNotice makes the account follow it at sign-in). Without one,
 * the account's setting shows, because the backend records its account events
 * while that's on (its default), so the person can see it and turn it off.
 */
export function isAnalyticsOn(
  consent: AnalyticsConsent | null,
  accountEnabled: boolean | undefined,
): boolean {
  if (consent) return consent === "accepted";
  return accountEnabled !== false;
}
