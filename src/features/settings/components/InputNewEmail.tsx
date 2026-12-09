import { useId, useRef, useState, type FormEvent } from "react";
import * as z from "zod/mini";
import { cn } from "cn";
import { Button } from "@/components/ui/Button";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { AccountRequestError, requestEmailChange } from "@/lib/api/account.api";
import { useAuthStore } from "@/lib/stores/authStore";
import { savePendingEmailChange } from "../pendingEmailChange";
import PasswordField from "./PasswordField";

const emailSchema = z.email();

export default function InputNewEmail({
  initialEmail = "",
  onCodeSent,
  onClose,
}: {
  initialEmail?: string;
  onClose: () => void;
  onCodeSent: (email: string, currentPassword: string) => void;
}) {
  const user = useAuthStore((state) => state.user);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const emailId = useId();
  const emailErrorId = useId();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending || !user) return;
    setFormError(null);

    const newEmail = email.trim();
    const nextEmailError = !emailSchema.safeParse(newEmail).success
      ? "Please enter a valid email address."
      : newEmail.toLowerCase() === user.email.toLowerCase()
        ? "That’s already your email address. Enter a different one."
        : null;
    const nextPasswordError = password ? null : "Enter your password.";
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    if (nextEmailError) return emailRef.current?.focus();
    if (nextPasswordError) return passwordRef.current?.focus();

    setSending(true);
    try {
      await requestEmailChange({ newEmail, currentPassword: password });
      savePendingEmailChange(user.id, newEmail);
      onCodeSent(newEmail, password);
    } catch (error) {
      const field = error instanceof AccountRequestError ? error.field : undefined;
      const message = error instanceof Error ? error.message : "We couldn’t send a code. Please try again.";
      if (field === "newEmail") {
        setEmailError(message);
        emailRef.current?.focus();
      } else if (field === "currentPassword") {
        setPasswordError(message);
        passwordRef.current?.focus();
      } else {
        setFormError(message);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3"
      aria-label="Change email form"
      noValidate
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={emailId} className="font-medium text-body-md leading-[100%]">
          New email
        </label>
        <input
          ref={emailRef}
          id={emailId}
          name="email"
          type="email"
          required
          aria-required
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? emailErrorId : undefined}
          placeholder="name@example.com"
          className={cn(
            "auth-input",
            emailError && "border-danger-600 focus:border-danger-600 focus:ring-danger-600/20",
          )}
          autoComplete="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setEmailError(null);
          }}
        />
        {emailError && (
          <p id={emailErrorId} role="alert" className="text-[14px] text-danger-600">
            {emailError}
          </p>
        )}
      </div>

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

      {formError && (
        <p role="alert" className="text-[14px] text-danger-600">
          {formError}
        </p>
      )}

      <div className="flex gap-3 mt-2">
        <Button isPrimary={false} onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          aria-disabled={sending || undefined}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
          {sending && <LoadingSpinner className="size-4" />}
          {sending ? "Sending code" : "Send code"}
        </Button>
      </div>
    </form>
  );
}
