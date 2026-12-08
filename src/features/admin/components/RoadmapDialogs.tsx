import { useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import type { Pathway, RoadmapStep, Stage } from "../careerRoadmap";
import { SelectField, TextAreaField, TextField } from "./FormFields";

type Option = { id: string; name: string };

function Actions({
  submitLabel,
  onClose,
  onDelete,
  deleteLabel,
  deleteBlocked,
}: {
  submitLabel: string;
  onClose: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  /** Why it can't be deleted yet. */
  deleteBlocked?: string;
}) {
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">{submitLabel}</Button>
        <Button isPrimary={false} onClick={onClose}>
          Cancel
        </Button>
        {onDelete && (
          <Button
            isPrimary={false}
            className="ml-auto !text-danger-700"
            disabled={Boolean(deleteBlocked)}
            onClick={onDelete}
          >
            {deleteLabel}
          </Button>
        )}
      </div>
      {onDelete && deleteBlocked && <p className="text-sm text-ink-muted">{deleteBlocked}</p>}
    </>
  );
}

/** Title and description, shared by the pathway and its stages. */
export function NamedDialog({
  heading,
  value,
  submitLabel,
  onSave,
  onClose,
  onDelete,
  deleteBlocked,
}: {
  heading: string;
  value: Pick<Pathway | Stage, "title" | "description">;
  submitLabel: string;
  onSave: (value: { title: string; description: string | null }) => void;
  onClose: () => void;
  onDelete?: () => void;
  deleteBlocked?: string;
}) {
  const [title, setTitle] = useState(value.title);
  const [description, setDescription] = useState(value.description ?? "");
  const [attempted, setAttempted] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    if (!title.trim()) return;
    onSave({ title: title.trim(), description: description.trim() || null });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={heading}>
      <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
        <TextField
          label="Title"
          value={title}
          onChange={setTitle}
          error={attempted && !title.trim() ? "Add a title." : undefined}
        />
        <TextAreaField label="Description" value={description} onChange={setDescription} />
        <Actions
          submitLabel={submitLabel}
          onClose={onClose}
          onDelete={onDelete}
          deleteLabel="Delete stage"
          deleteBlocked={deleteBlocked}
        />
      </form>
    </Dialog>
  );
}

function Checklist({
  legend,
  options,
  value,
  onChange,
  empty,
}: {
  legend: string;
  options: Option[];
  value: string[];
  onChange: (ids: string[]) => void;
  empty: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-medium text-ink">{legend}</legend>
      {options.length === 0 && <p className="text-sm text-ink-muted">{empty}</p>}
      <div className="flex max-h-40 flex-col gap-2 overflow-auto">
        {options.map((o) => (
          <label key={o.id} className="flex items-center gap-2 text-ink">
            <input
              type="checkbox"
              checked={value.includes(o.id)}
              onChange={(e) =>
                onChange(e.target.checked ? [...value, o.id] : value.filter((id) => id !== o.id))
              }
            />
            {o.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const NO_STAGE = "none";

export function StepDialog({
  step,
  isNew,
  stages,
  skills,
  resources,
  hasNewTasks,
  onSave,
  onClose,
  onDelete,
}: {
  step: RoadmapStep;
  isNew: boolean;
  stages: Stage[];
  skills: Option[];
  resources: Option[];
  /** The draft adds tasks to this step. */
  hasNewTasks: boolean;
  onSave: (step: RoadmapStep) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  const [form, setForm] = useState(step);
  const [attempted, setAttempted] = useState(false);
  const set = (patch: Partial<RoadmapStep>) => setForm((f) => ({ ...f, ...patch }));

  const missing = (value: string) =>
    attempted && !value.trim() ? "This is required." : undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    const required = [form.title, form.learningObjective, form.expectedActivity];
    if (required.some((value) => !value.trim())) return;
    onSave({
      ...form,
      title: form.title.trim(),
      learningObjective: form.learningObjective.trim(),
      expectedActivity: form.expectedActivity.trim(),
      description: form.description?.trim() || null,
      prerequisites: form.prerequisites?.trim() || null,
    });
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={isNew ? "Add a step" : "Edit step"}
    >
      <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
        <TextField
          label="Step title"
          value={form.title}
          onChange={(title) => set({ title })}
          error={missing(form.title)}
        />
        <TextAreaField
          label="Description"
          value={form.description ?? ""}
          onChange={(description) => set({ description })}
        />
        <TextAreaField
          label="Learning objective"
          value={form.learningObjective}
          onChange={(learningObjective) => set({ learningObjective })}
          error={missing(form.learningObjective)}
        />
        <TextAreaField
          label="Expected activity"
          value={form.expectedActivity}
          onChange={(expectedActivity) => set({ expectedActivity })}
          error={missing(form.expectedActivity)}
        />
        <TextAreaField
          label="Prerequisites"
          value={form.prerequisites ?? ""}
          onChange={(prerequisites) => set({ prerequisites })}
        />
        <SelectField
          label="Stage"
          value={form.stageId ?? NO_STAGE}
          onChange={(id) => set({ stageId: id === NO_STAGE ? null : id })}
          options={[
            { value: NO_STAGE, label: "No stage" },
            ...stages.map((s) => ({ value: s.id, label: s.title })),
          ]}
        />
        <Checklist
          legend="Skills it teaches"
          options={skills}
          value={form.skillIds}
          onChange={(skillIds) => set({ skillIds })}
          empty="Add skills on the Skills tab first."
        />
        <Checklist
          legend="Resources"
          options={resources}
          value={form.resourceIds}
          onChange={(resourceIds) => set({ resourceIds })}
          empty="Add resources on the Resources tab first."
        />
        {!isNew && hasNewTasks && (
          <p className="text-sm text-ink-muted">
            Deleting this step also removes the new tasks you added to it.
          </p>
        )}
        <Actions
          submitLabel={isNew ? "Add step" : "Save step"}
          onClose={onClose}
          onDelete={isNew ? undefined : onDelete}
          deleteLabel="Delete step"
        />
      </form>
    </Dialog>
  );
}
