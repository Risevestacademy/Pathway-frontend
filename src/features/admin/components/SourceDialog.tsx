import { useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { isValidUrl } from "../admin.editor";
import type { CareerSource } from "../careerSources";
import { TextField } from "./FormFields";

interface SourceDialogProps {
  /** The source being edited; null keeps the dialog closed. */
  source: CareerSource | null;
  onSave: (source: CareerSource) => void;
  onClose: () => void;
}

export function SourceDialog({ source, onSave, onClose }: SourceDialogProps) {
  return (
    <Dialog
      open={source !== null}
      onOpenChange={(open) => !open && onClose()}
      title="Edit source"
      description="Learners see sources under “Where this comes from”. A source needs a link so they can check it."
    >
      {source && (
        <SourceForm key={source.id} source={source} onSave={onSave} onClose={onClose} />
      )}
    </Dialog>
  );
}

function SourceForm({
  source,
  onSave,
  onClose,
}: SourceDialogProps & { source: CareerSource }) {
  const [name, setName] = useState(source.name);
  const [link, setLink] = useState(source.url ?? "");
  const [attempted, setAttempted] = useState(false);

  const nameError = name.trim() ? undefined : "Give the source a name. Required.";
  const linkError =
    link.trim() && !isValidUrl(link) ? "Enter a full link starting with https://" : undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    if (nameError || linkError) return;
    const url = link.trim() || null;
    onSave({
      id: source.id,
      name: name.trim(),
      url,
      // A changed link hasn't been checked yet.
      lastCheckedAt: url === source.url ? source.lastCheckedAt : null,
    });
  };

  return (
    <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
      <TextField
        label="Source name"
        value={name}
        onChange={setName}
        error={attempted ? nameError : undefined}
      />
      <TextField
        label="Link"
        type="url"
        value={link}
        onChange={setLink}
        placeholder="https://"
        error={attempted ? linkError : undefined}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit">Save source</Button>
        <Button isPrimary={false} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
