import { useRef, useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import {
  AccountRequestError,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  changePassword,
} from "@/lib/api/account.api";
import { useAuthStore } from "@/lib/stores/authStore";
import { signInAgain, useEndLocalSession } from "../accountSession";
import PasswordField from "./PasswordField";
import DialogOutcome from "./DialogOutcome";

type Status = "form" | "done" | "signed-out";
type Field = "currentPassword" | "newPassword" | "confirmPassword";
type Values = Record<Field, string>;

const FIELDS: Field[] = ["currentPassword", "newPassword", "confirmPassword"];

export default function ChangePasswordDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<Status>("form");
  const [saving, setSaving] = useState(false);
  const endSession = useEndLocalSession();

  const close = () => {
    if (saving) return;
    if (status === "signed-out") {
      void endSession("login");
      return;
    }
    setStatus("form");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={status === "form" ? "Change your password" : "Password changed"}
      description={
        status === "form"
          ? "Choose a new password. You will stay signed in on this device, and we will sign you out everywhere else."
          : undefined
      }
    >
      {open && status === "form" && (
        <ChangePasswordForm
          onCancel={close}
          onSavingChange={setSaving}
          onChanged={(staySignedIn) => setStatus(staySignedIn ? "done" : "signed-out")}
        />
      )}
      {open && status === "done" && (
        <DialogOutcome
          message="Your new password is saved. We signed you out on your other devices."
          action="Done"
          onAction={close}
        />
      )}
      {open && status === "signed-out" && (
        <DialogOutcome
          message="Your new password is saved. Sign in again with it to carry on."
          action="Sign in again"
          onAction={() => void endSession("login")}
        />
      )}
    </Modal>
  );
}

function ChangePasswordForm({
  onCancel,
  onSavingChange,
  onChanged,
}: {
  onCancel: () => void;
  onSavingChange: (saving: boolean) => void;
  onChanged: (staySignedIn: boolean) => void;
}) {
  const email = useAuthStore((state) => state.user?.email ?? "");
  const [values, setValues] = useState<Values>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Partial<Values>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({});

  const update = (field: Field) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const showErrors = (next: Partial<Values>) => {
    setErrors(next);
    const first = FIELDS.find((field) => next[field]);
    if (first) inputs.current[first]?.focus();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setFormError(null);

    const next: Partial<Values> = {};
    if (!values.currentPassword) next.currentPassword = "Enter your current password.";
    if (values.newPassword.length < PASSWORD_MIN_LENGTH) {
      next.newPassword = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
    } else if (values.newPassword.length > PASSWORD_MAX_LENGTH) {
      next.newPassword = `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`;
    }
    if (values.confirmPassword !== values.newPassword) {
      next.confirmPassword = "Must match new password.";
    }
    if (Object.keys(next).length > 0) {
      showErrors(next);
      return;
    }

    setSaving(true);
    onSavingChange(true);
    try {
      await changePassword(values);
      const staySignedIn = await signInAgain(email, values.newPassword);
      onChanged(staySignedIn);
    } catch (error) {
      const field = error instanceof AccountRequestError ? error.field : undefined;
      const message =
        error instanceof Error ? error.message : "We couldn’t change your password. Please try again.";
      if (field && (FIELDS as string[]).includes(field)) {
        showErrors({ [field]: message });
      } else {
        setFormError(message);
      }
    } finally {
      setSaving(false);
      onSavingChange(false);
    }
  };

  return (
    <form
      aria-label="Change password form"
      className="flex flex-col gap-3"
      onSubmit={handleSubmit}
      noValidate
    >
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        value={values.currentPassword}
        onChange={update("currentPassword")}
        error={errors.currentPassword}
        inputRef={(node) => {
          inputs.current.currentPassword = node;
        }}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        value={values.newPassword}
        onChange={update("newPassword")}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
        error={errors.newPassword}
        inputRef={(node) => {
          inputs.current.newPassword = node;
        }}
      />
      <PasswordField
        label="Confirm new password"
        autoComplete="new-password"
        value={values.confirmPassword}
        onChange={update("confirmPassword")}
        error={errors.confirmPassword}
        inputRef={(node) => {
          inputs.current.confirmPassword = node;
        }}
      />

      {formError && (
        <p role="alert" className="text-[14px] text-danger-600">
          {formError}
        </p>
      )}

      <div className="flex gap-3 mt-2">
        <Button
          isPrimary={false}
          onClick={onCancel}
          aria-disabled={saving || undefined}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          aria-disabled={saving || undefined}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
          {saving && <LoadingSpinner className="size-4" />}
          {saving ? "Updating password" : "Update password"}
        </Button>
      </div>
    </form>
  );
}
