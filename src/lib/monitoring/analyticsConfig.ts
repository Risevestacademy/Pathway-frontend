import type { CaptureResult } from "posthog-js";
import { redactDeep } from "./redact";

export const analyticsOptions = {
  api_host: import.meta.env.VITE_POSTHOG_HOST,
  capture_pageview: "history_change",
  defaults: "2026-05-30",
  // Only the named events and page views (PRD FR-09). Autocapture would record the text of
  // clicked elements, such as names, emails or feedback, and replays would record the screen.
  autocapture: false,
  disable_session_recording: true,
  debug: import.meta.env.DEV,
  before_send: (event: CaptureResult | null) => (event ? redactDeep(event) : event),
} as const;
