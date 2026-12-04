import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import { feedbackErrorMessage } from "../../../lib/api/adminFeedback.errors";
import {
  NOTE_MAX_LENGTH,
  addFeedbackNote,
  fetchFeedbackNotes,
} from "../../../lib/api/adminFeedbackNotes.api";
import { queryKeys } from "../../../lib/queryKeys";
import { dayLabel, timeLabel } from "../admin.workflow";
import { TextAreaField } from "./FormFields";

/** A report's internal notes, and a box to add one. */
export function ReportNotes({ reportId }: { reportId: string }) {
  const queryClient = useQueryClient();
  const queryKey = [...queryKeys.admin.feedback, reportId, "notes"];
  const notes = useQuery({ queryKey, queryFn: () => fetchFeedbackNotes(reportId) });
  const add = useMutation({
    mutationFn: (body: string) => addFeedbackNote(reportId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  const [text, setText] = useState("");
  const body = text.trim();
  const tooLong = body.length > NOTE_MAX_LENGTH;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    add.mutate(body, { onSuccess: () => setText("") });
  };

  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-line-strong p-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink">Internal notes</h2>
        <p className="mt-1 text-sm text-ink-muted">Learners never see these.</p>
      </div>

      {notes.isPending ? (
        <p className="text-sm text-ink-muted">Loading notes...</p>
      ) : notes.isError ? (
        <p className="text-sm text-danger-700">{feedbackErrorMessage(notes.error)}</p>
      ) : notes.data.length === 0 ? (
        <p className="text-sm text-ink-muted">No notes yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.data.map((note) => (
            <li key={note.id} className="rounded-2xl bg-surface-muted p-4">
              <p className="whitespace-pre-wrap text-ink">{note.body}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {dayLabel(note.createdAt)}, {timeLabel(note.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="flex flex-col items-start gap-3">
        <div className="w-full">
          <TextAreaField
            label="Add a note"
            value={text}
            onChange={setText}
            error={tooLong ? "Keep the note to 2,000 characters or fewer." : undefined}
          />
        </div>
        {add.isError && (
          <p role="alert" className="text-sm text-danger-700">
            Couldn’t add the note. Try again.
          </p>
        )}
        <Button type="submit" disabled={!body || tooLong || add.isPending}>
          Add note
        </Button>
      </form>
    </section>
  );
}
