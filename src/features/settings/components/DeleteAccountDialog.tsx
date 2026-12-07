import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useId, useRef, useState, type FormEvent } from "react";
import { cn } from "cn";
import {
  AccountRequestError,
  DELETE_CONFIRMATION,
  deleteAccount,
} from "@/lib/api/account.api";
import { useEndLocalSession } from "../accountSession";
import DialogOutcome from "./DialogOutcome";
import PasswordField from "./PasswordField";

/**
 * Deleting needs the password and the typed confirmation (both checked by the
 * backend). Afterwards the session is already gone on the backend; leaving
 * the dialog signs out here and goes to the landing page.
 */
export default function DeleteAccountDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const endSession = useEndLocalSession();

  const close = () => {
    if (busy) return;
    if (deleted) {
      void endSession("home");
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={deleted ? "Your account is deleted" : "Delete your account?"}
      description={
        deleted
          ? undefined
          : "This permanently removes your profile, pathways, progress and saved careers. We cannot get them back for you."
      }
    >
      {open && !deleted && (
        <DeleteAccountForm
          onCancel={close}
          onBusyChange={setBusy}
          onDeleted={() => setDeleted(true)}
        />
      )}
      {open && deleted && (
        <DialogOutcome
          message="We’ve removed your profile, pathways and progress, and signed you out. A confirmation is on its way to your email."
          action="Go to the home page"
          onAction={() => void endSession("home")}
        />
      )}
    </Modal>
  );
}

function DeleteAccountForm({
  onCancel,
  onBusyChange,
  onDeleted,
}: {
  onCancel: () => void;
  onBusyChange: (busy: boolean) => void;
  onDeleted: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (deleting) return;
    setFormError(null);

    const nextPasswordError = password ? null : "Enter your password.";
    const nextConfirmError =
      confirmText === DELETE_CONFIRMATION
        ? null
        : `Type ${DELETE_CONFIRMATION} in capital letters to confirm.`;
    setPasswordError(nextPasswordError);
    setConfirmError(nextConfirmError);
    if (nextPasswordError) return passwordRef.current?.focus();
    if (nextConfirmError) return confirmRef.current?.focus();

    setDeleting(true);
    onBusyChange(true);
    try {
      await deleteAccount({ currentPassword: password, confirm: confirmText });
      onDeleted();
    } catch (error) {
      const field = error instanceof AccountRequestError ? error.field : undefined;
      const message =
        error instanceof Error ? error.message : "We couldn’t delete your account. Please try again.";
      if (field === "currentPassword") {
        setPasswordError(message);
        passwordRef.current?.focus();
      } else if (field === "confirm") {
        setConfirmError(message);
        confirmRef.current?.focus();
      } else {
        setFormError(message);
      }
    } finally {
      setDeleting(false);
      onBusyChange(false);
    }
  };

  return (
    <form
      aria-label="Delete account form"
      className="flex flex-col gap-6"
      onSubmit={handleSubmit}
      noValidate
    >
      <p className="p-2.5 rounded-lg bg-canvas text-[14px] leading-5 text-grey-600">
        Want a copy first? Use Download my data on the Privacy and data page
        before you delete.
      </p>

      <div className="flex flex-col gap-4">
        <PasswordField
          label="Your password"
          autoComplete="current-password"
          value={password}
          onChange={(value) => {
            setPassword(value);
            setPasswordError(null);
          }}
          error={passwordError}
          inputRef={passwordRef}
        />

        <div className="flex flex-col gap-2 font-medium">
          <label htmlFor={inputId}>Type {DELETE_CONFIRMATION} to confirm</label>
          <input
            ref={confirmRef}
            id={inputId}
            aria-invalid={confirmError ? true : undefined}
            aria-describedby={confirmError ? errorId : undefined}
            type="text"
            name="confirm delete"
            placeholder={DELETE_CONFIRMATION}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
            aria-required
            onChange={(event) => {
              setConfirmText(event.target.value);
              setConfirmError(null);
            }}
            value={confirmText}
            className={cn(
              "border rounded-lg px-4 py-2.75 outline-none border-grey-200 placeholder:text-ink-muted focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 font-medium",
              confirmError && "border-danger-600 focus:border-danger-600 focus:ring-danger-600/20",
            )}
          />
          {confirmError && (
            <p id={errorId} role="alert" className="text-[14px] text-danger-600">
              {confirmError}
            </p>
          )}
        </div>

        {formError && (
          <p role="alert" className="text-[14px] text-danger-600">
            {formError}
          </p>
        )}

        <div className="flex gap-3 mt-2">
          <Button isPrimary={false} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            isPrimary={false}
            aria-disabled={deleting || undefined}
            className="bg-danger-600! border-danger-700! text-white hover:bg-danger-700 hover:border-danger-700 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            {deleting && <LoadingSpinner className="size-4" />}
            {deleting ? "Deleting your account" : "Delete my account"}
          </Button>
        </div>
      </div>
    </form>
  );
}
