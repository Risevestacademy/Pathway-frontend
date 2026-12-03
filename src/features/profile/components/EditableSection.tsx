import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { UpdateProfileInput } from "../../../lib/api/users.api";
import { SkillButton } from "../../skillCheck/components/SkillButton";
import { useUpdateProfile } from "../hooks/useUpdateProfile";
import { sectionSaveError } from "../profile.utils";
import { ProfileSection } from "./ProfileSection";

/** A label and its saved value, or null when nothing is saved for it. */
export interface SavedDetail {
  label: string;
  value: string | null;
}

/**
 * A profile section that shows what is saved and switches to a form to change it.
 * The card owns its draft; this owns editing, saving and the messages around it.
 */
export function EditableSection({
  title,
  description,
  what,
  details,
  form,
  onStart,
  getChanges,
  formReady = true,
}: {
  title: string;
  description: string;
  /** For messages, e.g. "your education". */
  what: string;
  details: SavedDetail[];
  form: ReactNode;
  /** Fills the draft from what is saved. */
  onStart: () => void;
  /** The fields to send, or null when nothing changed. */
  getChanges: () => UpdateProfileInput | null;
  /** False while the options the form needs are still loading. */
  formReady?: boolean;
}) {
  const update = useUpdateProfile();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const hasDetails = details.some((detail) => detail.value);
  const actionId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const returnFocus = useRef(false);

  // The Edit button and the form replace each other, so move focus between them.
  useEffect(() => {
    if (editing) {
      formRef.current?.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
    } else if (returnFocus.current) {
      returnFocus.current = false;
      document.getElementById(actionId)?.focus();
    }
  }, [editing, actionId]);

  const stopEditing = () => {
    returnFocus.current = true;
    setEditing(false);
  };

  const start = () => {
    onStart();
    setSaved(false);
    update.reset();
    setEditing(true);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const changes = getChanges();
    if (!changes) {
      stopEditing();
      return;
    }
    update.mutate(changes, {
      onSuccess: () => {
        stopEditing();
        setSaved(true);
      },
    });
  };

  return (
    <ProfileSection
      title={title}
      action={
        !editing && (
          <SkillButton
            id={actionId}
            isPrimary={false}
            aria-label={`${hasDetails ? "Edit" : "Add"} ${title.toLowerCase()}`}
            onClick={start}
          >
            {hasDetails ? "Edit" : "Add"}
          </SkillButton>
        )
      }
    >
      <p className="text-sm leading-5 text-grey-600">{description}</p>

      {editing ? (
        <form ref={formRef} noValidate aria-label={`Edit ${title.toLowerCase()}`} onSubmit={submit} className="flex flex-col gap-3">
          {form}
          {update.isError && (
            <p role="alert" className="text-sm leading-5 text-danger-700">
              {sectionSaveError(update.error, what)}
            </p>
          )}
          <div className="flex gap-3">
            <SkillButton isPrimary={false} disabled={update.isPending} onClick={stopEditing}>
              Cancel
            </SkillButton>
            <SkillButton type="submit" disabled={!formReady || update.isPending}>
              {update.isPending ? "Saving" : "Save"}
            </SkillButton>
          </div>
        </form>
      ) : hasDetails ? (
        <dl className="flex flex-col gap-2">
          {details.map((detail) => (
            <div key={detail.label} className="flex flex-wrap gap-x-2 text-sm leading-5">
              <dt className="text-grey-500">{detail.label}:</dt>
              <dd className="font-medium text-ink">{detail.value ?? "Not added"}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm leading-5 text-grey-500">Nothing added yet.</p>
      )}

      {/* Always mounted, so screen readers hear the message when it appears. */}
      <p role="status" className={saved && !editing ? "text-sm leading-5 text-success-700" : "sr-only"}>
        {saved && !editing ? `${title} saved.` : ""}
      </p>
    </ProfileSection>
  );
}

/** A labelled control in a profile form. */
export function ProfileField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm leading-5 font-medium text-ink">
        {label}
      </label>
      {children}
    </div>
  );
}
