import { useId, useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import {
  COST_STATUS_LABEL,
  RESOURCE_KIND_LABEL,
  todayInput,
  toResourceForm,
  toResourceSnapshot,
  validateResourceForm,
  type CareerResource,
  type ResourceCostStatus,
  type ResourceFormValues,
  type ResourceKind,
  type ResourceSnapshot,
} from "../careerContent";
import { isTempId } from "../careerRoadmap";
import { SelectField, TextAreaField, TextField } from "./FormFields";

/** The resource being edited, with its values as they stand in the draft; null keeps the dialog closed. */
export type ResourceDialogTarget = {
  resource: CareerResource;
  current: ResourceSnapshot;
  edited: boolean;
} | null;

const TYPE_OPTIONS = (Object.keys(RESOURCE_KIND_LABEL) as ResourceKind[]).map((value) => ({
  value,
  label: RESOURCE_KIND_LABEL[value],
}));
const COST_OPTIONS = (Object.keys(COST_STATUS_LABEL) as ResourceCostStatus[]).map((value) => ({
  value,
  label: COST_STATUS_LABEL[value],
}));

const KEEP_HINT = "We can’t show the current value here. Leave it blank to keep it.";

interface ResourceDialogProps {
  target: ResourceDialogTarget;
  onSave: (snapshot: ResourceSnapshot) => void;
  /** Takes the resource back to its live values, or removes a new one. */
  onUndo: () => void;
  onClose: () => void;
}

export function ResourceDialog({ target, onSave, onUndo, onClose }: ResourceDialogProps) {
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => !open && onClose()}
      title={target && isTempId(target.resource.id) && !target.edited ? "Add resource" : "Edit resource"}
      description="Your changes go into this career’s draft when you save it, and reach learners once they’re reviewed and published."
    >
      {target && (
        <ResourceForm
          key={target.resource.id}
          target={target}
          onSave={onSave}
          onUndo={onUndo}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}

function ResourceForm({
  target: { resource, current, edited },
  onSave,
  onUndo,
  onClose,
}: Omit<ResourceDialogProps, "target"> & { target: NonNullable<ResourceDialogTarget> }) {
  const [values, setValues] = useState<ResourceFormValues>(() => toResourceForm(current));
  const [attempted, setAttempted] = useState(false);
  const statusName = useId();

  const errors = validateResourceForm(values, resource.live);
  const shown = attempted ? errors : {};
  const set = (patch: Partial<ResourceFormValues>) => setValues((v) => ({ ...v, ...patch }));
  /** Fields the admin read doesn't return, unless the draft has them. */
  const hidden = (key: keyof ResourceSnapshot) => current[key] === undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    if (Object.keys(errors).length > 0) return;
    onSave(toResourceSnapshot(values, current));
  };

  return (
    <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
      <p className="text-sm text-ink-muted">
        {resource.stepTitles.length > 0
          ? `Used in ${resource.stepTitles.join(", ")}. A change here shows wherever it’s used.`
          : "Not on a step yet. Attach it on the Roadmap tab."}
      </p>
      <TextField
        label="Title"
        value={values.title}
        onChange={(title) => set({ title })}
        error={shown.title}
      />
      <TextField
        label="Provider"
        value={values.provider}
        onChange={(provider) => set({ provider })}
        error={shown.provider}
      />
      <TextField
        label="Link"
        type="url"
        value={values.url}
        onChange={(url) => set({ url })}
        placeholder="https://"
        error={shown.url}
        hint="To replace a broken link, paste the new one and update the title and provider to match."
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          label="Type"
          value={values.type}
          onChange={(type) => set({ type })}
          options={TYPE_OPTIONS}
        />
        <SelectField
          label="Cost"
          value={values.costStatus}
          onChange={(costStatus) => set({ costStatus })}
          options={COST_OPTIONS}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Certification cost"
          value={values.certificationCost}
          onChange={(certificationCost) => set({ certificationCost })}
          inputMode="decimal"
          placeholder="49.99"
          error={shown.certificationCost}
          hint={hidden("certificationCost") ? KEEP_HINT : "Leave blank if there’s no exam fee."}
        />
        <TextField
          label="Currency"
          value={values.certificationCurrency}
          onChange={(certificationCurrency) => set({ certificationCurrency })}
          autoCapitalize="characters"
          placeholder="USD"
          error={shown.certificationCurrency}
          hint="A three-letter code, needed with a cost."
        />
      </div>
      <TextAreaField
        label="Why this resource"
        value={values.curationRationale}
        onChange={(curationRationale) => set({ curationRationale })}
        error={shown.curationRationale}
        hint={
          hidden("curationRationale")
            ? "We can’t show the current reason here, so write it again. Learners see it under “Why this resource”."
            : "Learners see this under “Why this resource”."
        }
      />
      <TextField
        label="Link last checked"
        type="date"
        max={todayInput()}
        value={values.lastChecked}
        onChange={(lastChecked) => set({ lastChecked })}
        error={shown.lastChecked}
        hint="Learners see this date. Change it when you’ve opened the link and it works."
      />
      <TextAreaField
        label="Description"
        value={values.description}
        onChange={(description) => set({ description })}
        hint={hidden("description") ? KEEP_HINT : undefined}
      />
      <TextField
        label="Estimated weeks"
        value={values.estimatedWeeks}
        onChange={(estimatedWeeks) => set({ estimatedWeeks })}
        inputMode="numeric"
        error={shown.estimatedWeeks}
        hint={hidden("estimatedWeeks") ? KEEP_HINT : undefined}
      />
      <TextAreaField
        label="Outcomes (one per line)"
        value={values.outcomes}
        onChange={(outcomes) => set({ outcomes })}
        hint={hidden("outcomes") ? KEEP_HINT : undefined}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium text-ink">Availability</legend>
        <label className="flex items-start gap-2 text-ink">
          <input
            type="radio"
            name={statusName}
            className="mt-1.5"
            checked={values.status === "ACTIVE"}
            onChange={() => set({ status: "ACTIVE" })}
          />
          <span>Active: learners see it on the roadmap</span>
        </label>
        <label className="flex items-start gap-2 text-ink">
          <input
            type="radio"
            name={statusName}
            className="mt-1.5"
            checked={values.status === "WITHDRAWN"}
            onChange={() => set({ status: "WITHDRAWN" })}
          />
          <span>Withdrawn: hidden from learners, e.g. when the link is broken</span>
        </label>
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">Apply changes</Button>
        <Button isPrimary={false} onClick={onClose}>
          Cancel
        </Button>
        <div className="ml-auto flex flex-wrap gap-3">
          {edited && !isTempId(resource.id) && (
            <Button isPrimary={false} onClick={onUndo}>
              Undo my changes
            </Button>
          )}
          {/* A new resource is dropped from the draft; a live one is withdrawn. */}
          {(isTempId(resource.id) ? edited : current.status === "ACTIVE") && (
            <Button
              isPrimary={false}
              className="!text-danger-700"
              onClick={() =>
                isTempId(resource.id) ? onUndo() : onSave({ ...current, status: "WITHDRAWN" })
              }
            >
              Delete resource
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
