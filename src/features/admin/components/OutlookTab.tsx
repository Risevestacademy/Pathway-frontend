import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import {
  OUTLOOK_TYPE_LABEL,
  emptyOutlook,
  outlookSummary,
  type OutlookEdits,
  type OutlookFields,
  type OutlookRow,
} from "../careerOutlook";
import { isTempId } from "../careerRoadmap";
import { isDeleted } from "../keyedEdits";
import { OutlookDialog } from "./OutlookDialog";

type Editing = { id: string; value: OutlookFields; isNew: boolean } | null;

/** The pay, growth and demand figures learners see on the career. */
export function OutlookTab({
  careerId,
  rows,
  edits,
  sources,
  nextId,
  onChange,
}: {
  careerId: string;
  /** The live rows. */
  rows: OutlookRow[];
  edits: OutlookEdits;
  sources: { id: string; name: string }[];
  /** The temp id the next new row gets. */
  nextId: string;
  onChange: (edits: OutlookEdits) => void;
}) {
  const [editing, setEditing] = useState<Editing>(null);

  const shown = [
    ...rows.map(({ id, ...row }) => ({ id, edit: edits[id] ?? row })),
    ...Object.entries(edits)
      .filter(([id]) => isTempId(id))
      .map(([id, edit]) => ({ id, edit })),
  ].flatMap(({ id, edit }) => (isDeleted(edit) ? [] : [{ id, value: edit }]));

  const remove = (id: string) => {
    const next = { ...edits };
    if (isTempId(id)) delete next[id];
    else next[id] = { deleted: true };
    onChange(next);
    setEditing(null);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">Outlook</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Pay, growth and demand figures, each with where and when it applies.
          </p>
        </div>
        <Button
          onClick={() =>
            setEditing({ id: nextId, value: { ...emptyOutlook(), careerId }, isNew: true })
          }
        >
          Add figures
        </Button>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line-strong">
        {shown.length === 0 ? (
          <StateMessage
            kind="empty"
            title="No figures yet"
            body="Add pay, growth or demand figures for this career."
          />
        ) : (
          <ul className="divide-y divide-line">
            {shown.map(({ id, value }) => {
              const name = `${OUTLOOK_TYPE_LABEL[value.type]}, ${value.geography}`;
              return (
                <li key={id} className="flex items-center justify-between gap-4 px-6 py-4">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">{name}</p>
                    <p className="text-sm text-ink-muted">
                      {outlookSummary(value)} · {value.period} ·{" "}
                      {sources.find((s) => s.id === value.sourceId)?.name ?? "No source"}
                    </p>
                  </div>
                  <Button
                    isPrimary={false}
                    aria-label={`Edit ${name}`}
                    onClick={() => setEditing({ id, value, isNew: false })}
                  >
                    Edit
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {editing && (
        <OutlookDialog
          row={editing.value}
          isNew={editing.isNew}
          sources={sources}
          onClose={() => setEditing(null)}
          onSave={(value) => {
            onChange({ ...edits, [editing.id]: value });
            setEditing(null);
          }}
          onDelete={() => remove(editing.id)}
        />
      )}
    </div>
  );
}
