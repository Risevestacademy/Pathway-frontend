import { useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { isValidUrl } from "../admin.editor";
import { COST_LABEL, TYPE_LABEL, type ResourceSnapshot } from "../careerResources";
import { SelectField, TextAreaField, TextField } from "./FormFields";

const toOptions = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

interface ResourceDialogProps {
  /** The resource being edited; null keeps the dialog closed. */
  resource: ResourceSnapshot | null;
  /** Not saved to the draft yet, so there is nothing to delete. */
  isNew: boolean;
  onDelete: () => void;
  onSave: (resource: ResourceSnapshot) => void;
  onClose: () => void;
}

export function ResourceDialog({ resource, ...props }: ResourceDialogProps) {
  const { isNew, onClose } = props;
  return (
    <Dialog
      open={resource !== null}
      onOpenChange={(open) => !open && onClose()}
      title={isNew ? "Add a resource" : "Edit resource"}
      description="Learners see these details on every roadmap step that uses the resource. Deleting it removes it from all of them."
    >
      {resource && <ResourceForm resource={resource} {...props} />}
    </Dialog>
  );
}

function ResourceForm({
  resource,
  isNew,
  onDelete,
  onSave,
  onClose,
}: ResourceDialogProps & { resource: ResourceSnapshot }) {
  const [form, setForm] = useState(resource);
  const [attempted, setAttempted] = useState(false);
  const set = (patch: Partial<ResourceSnapshot>) => setForm((f) => ({ ...f, ...patch }));

  const errors = {
    title: form.title.trim() ? undefined : "Give the resource a title. Required.",
    url: isValidUrl(form.url) ? undefined : "Enter a full link starting with https://",
    provider: form.provider.trim() ? undefined : "Say who provides it. Required.",
    curationRationale: form.curationRationale.trim()
      ? undefined
      : "Say why it was chosen. Required.",
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    if (Object.values(errors).some(Boolean)) return;
    onSave({
      ...form,
      title: form.title.trim(),
      url: form.url.trim(),
      provider: form.provider.trim(),
      curationRationale: form.curationRationale.trim(),
      description: form.description?.trim() || null,
    });
  };

  const shown = attempted ? errors : ({} as Partial<typeof errors>);

  return (
    <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
      <TextField
        label="Title"
        value={form.title}
        onChange={(title) => set({ title })}
        error={shown.title}
      />
      <TextField
        label="Link"
        type="url"
        value={form.url}
        onChange={(url) => set({ url })}
        placeholder="https://"
        error={shown.url}
      />
      <TextField
        label="Provider"
        value={form.provider}
        onChange={(provider) => set({ provider })}
        error={shown.provider}
      />
      <TextAreaField
        label="Description"
        value={form.description ?? ""}
        onChange={(description) => set({ description })}
      />
      <TextAreaField
        label="Why this resource"
        value={form.curationRationale}
        onChange={(curationRationale) => set({ curationRationale })}
      />
      {shown.curationRationale && (
        <p role="alert" className="text-sm text-danger-700">
          {shown.curationRationale}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          label="Type"
          value={form.type}
          onChange={(type) => set({ type })}
          options={toOptions(TYPE_LABEL)}
        />
        <SelectField
          label="Cost"
          value={form.costStatus}
          onChange={(costStatus) => set({ costStatus })}
          options={toOptions(COST_LABEL)}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">Save resource</Button>
        <Button isPrimary={false} onClick={onClose}>
          Cancel
        </Button>
        {!isNew && (
          <Button isPrimary={false} className="ml-auto !text-danger-700" onClick={onDelete}>
            Delete resource
          </Button>
        )}
      </div>
    </form>
  );
}
