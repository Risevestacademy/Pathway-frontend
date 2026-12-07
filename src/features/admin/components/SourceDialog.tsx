import { useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import {
  todayInput,
  toSourceForm,
  toSourceSnapshot,
  validateSourceForm,
  type CareerSource,
  type SourceFormValues,
  type SourceSnapshot,
} from "../careerContent";
import { TextField } from "./FormFields";

/** The source being edited, with its values as they stand in the draft; null keeps the dialog closed. */
export type SourceDialogTarget = {
  source: CareerSource;
  current: SourceSnapshot;
  edited: boolean;
} | null;

interface SourceDialogProps {
  target: SourceDialogTarget;
  onSave: (snapshot: SourceSnapshot) => void;
  /** Takes the source back to its live values. */
  onUndo: () => void;
  onClose: () => void;
}

export function SourceDialog({ target, onSave, onUndo, onClose }: SourceDialogProps) {
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Edit source"
      description="Learners see the source’s name, link and checked date beside the career’s figures. Your changes go into this career’s draft when you save it, and reach learners once they’re reviewed and published."
    >
      {target && (
        <SourceForm
          key={target.source.id}
          target={target}
          onSave={onSave}
          onUndo={onUndo}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}

function SourceForm({
  target: { source, current, edited },
  onSave,
  onUndo,
  onClose,
}: Omit<SourceDialogProps, "target"> & { target: NonNullable<SourceDialogTarget> }) {
  const [values, setValues] = useState<SourceFormValues>(() => toSourceForm(current));
  const [attempted, setAttempted] = useState(false);

  const errors = validateSourceForm(values, source.live);
  const shown = attempted ? errors : {};
  const set = (patch: Partial<SourceFormValues>) => setValues((v) => ({ ...v, ...patch }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    if (Object.keys(errors).length > 0) return;
    onSave(toSourceSnapshot(values, current));
  };

  return (
    <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
      <p className="text-sm text-ink-muted">
        Used for {source.usedFor.join("; ")}. A change here shows wherever it’s used.
      </p>
      <TextField
        label="Source name"
        value={values.name}
        onChange={(name) => set({ name })}
        error={shown.name}
      />
      <TextField
        label="Link"
        type="url"
        value={values.url}
        onChange={(url) => set({ url })}
        placeholder="https://"
        error={shown.url}
        hint="Learners can’t check a source without a link."
      />
      <TextField
        label="Link last checked"
        type="date"
        max={todayInput()}
        value={values.lastChecked}
        onChange={(lastChecked) => set({ lastChecked })}
        error={shown.lastChecked}
        hint="Change it when you’ve opened the link and the figures still match."
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit">Apply changes</Button>
        <Button isPrimary={false} onClick={onClose}>
          Cancel
        </Button>
        {edited && (
          <Button isPrimary={false} className="ml-auto" onClick={onUndo}>
            Undo my changes
          </Button>
        )}
      </div>
    </form>
  );
}
