import { api } from "./axios";

/** An internal note on a report. Never shown publicly; names its author by id only. */
export interface FeedbackNote {
  id: string;
  feedbackId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export const NOTE_MAX_LENGTH = 2000;

const unwrap = <T>(body: unknown) =>
  (body && typeof body === "object" && "data" in body ? body.data : body) as T;

/** GET /admin/feedback/{id}: the report's internal notes. */
export async function fetchFeedbackNotes(id: string): Promise<FeedbackNote[]> {
  const { data } = await api.get<unknown>(`/admin/feedback/${encodeURIComponent(id)}`);
  return unwrap<{ notes?: FeedbackNote[] }>(data).notes ?? [];
}

/** POST /admin/feedback/{id}/notes. Reviewers and above; 1 to 2,000 characters. */
export async function addFeedbackNote(id: string, body: string): Promise<FeedbackNote> {
  const { data } = await api.post<unknown>(`/admin/feedback/${encodeURIComponent(id)}/notes`, {
    body,
  });
  return unwrap<FeedbackNote>(data);
}
