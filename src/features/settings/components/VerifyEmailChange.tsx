import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type ClipboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "cn";
import { useResendCooldown } from "@/features/auth/hooks/useResendCooldown";
import { useAuthStore } from "@/lib/stores/authStore";
import { verifyEmailChange, type AccountUser } from "@/lib/api/account.api";
import { clearPendingEmailChange } from "../pendingEmailChange";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

const CODE_LENGTH = 6;

export default function VerifyEmailChange({
  onClose,
  onVerified,
  onBusyChange,
  onResend,
  onStartAgain,
}: {
  onClose: () => void;
  /** Runs once the code is accepted; the form stays busy until it settles. */
  onVerified: (user: AccountUser) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
  /** Sends a new code. Missing when the password isn't known (after a reload). */
  onResend?: () => Promise<void>;
  /** Back to the first step, to enter the password again. */
  onStartAgain: () => void;
}) {
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { remaining, start } = useResendCooldown();
  const userId = useAuthStore((state) => state.user?.id);
  const errorId = useId();

  const code = digits.join("");
  const isComplete = code.length === CODE_LENGTH;

  const focusAt = (idx: number) =>
    inputs.current[Math.min(Math.max(idx, 0), CODE_LENGTH - 1)]?.focus();

  const handleChange = (idx: number, value: string) => {
    setErrorMessage(null);
    const entered = value.replace(/\D/g, "");
    if (!entered) {
      setDigits((current) => current.map((d, i) => (i === idx ? "" : d)));
      return;
    }

    setDigits((current) => {
      const next = [...current];
      entered
        .slice(0, CODE_LENGTH - idx)
        .split("")
        .forEach((digit, offset) => {
          next[idx + offset] = digit;
        });
      return next;
    });
    focusAt(idx + entered.length);
  };

  const handleKeyDown = (idx: number, event: KeyboardEvent) => {
    if (event.key === "Backspace" && !digits[idx]) {
      focusAt(idx - 1);
    } else if (event.key === "ArrowLeft") {
      focusAt(idx - 1);
    } else if (event.key === "ArrowRight") {
      focusAt(idx + 1);
    }
  };

  const handlePaste = (event: ClipboardEvent) => {
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, CODE_LENGTH);
    if (!pasted) return;

    event.preventDefault();
    setErrorMessage(null);
    setDigits(Array.from({ length: CODE_LENGTH }, (_, i) => pasted[i] ?? ""));
    focusAt(pasted.length);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!isComplete) {
      setErrorMessage("Enter all 6 digits of the code.");
      focusAt(digits.findIndex((digit) => !digit));
      return;
    }

    setErrorMessage(null);
    setNotice(null);
    setIsSubmitting(true);
    onBusyChange(true);

    try {
      const user = await verifyEmailChange(code);
      if (userId) clearPendingEmailChange(userId);
      await onVerified(user);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "We couldn’t confirm your email. Please try again.",
      );
      focusAt(0);
    } finally {
      setIsSubmitting(false);
      onBusyChange(false);
    }
  };

  const handleResend = async () => {
    if (isResending || remaining > 0) return;
    if (!onResend) {
      onStartAgain();
      return;
    }

    setErrorMessage(null);
    setNotice(null);
    setIsResending(true);

    try {
      await onResend();
      start();
      setDigits(Array(CODE_LENGTH).fill(""));
      setNotice("We’ve sent a new code to your new email.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "We couldn’t send a new code. Please try again.",
      );
    } finally {
      setIsResending(false);
    }
  };

  const resendUnavailable = isResending || remaining > 0;

  return (
    <form
      aria-label="Input confirmation code"
      className="flex flex-col gap-5"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="flex flex-col gap-3">
        <div role="group" aria-label="Verification code" className="flex gap-2.5">
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={(node) => {
                inputs.current[idx] = node;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={idx === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${idx + 1} of ${CODE_LENGTH}`}
              aria-invalid={errorMessage ? true : undefined}
              aria-describedby={errorMessage ? errorId : undefined}
              value={digit}
              maxLength={CODE_LENGTH}
              autoFocus={idx === 0}
              onChange={(event) => handleChange(idx, event.target.value)}
              onKeyDown={(event) => handleKeyDown(idx, event)}
              onPaste={handlePaste}
              onFocus={(event) => event.target.select()}
              className={cn(
                "size-11 min-[380px]:size-12 sm:size-14 rounded-xl border border-grey-300 bg-white text-center text-xl font-semibold text-ink outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20",
                errorMessage &&
                  "border-danger-600 focus:border-danger-600 focus:ring-danger-600/20",
              )}
            />
          ))}
        </div>
        {errorMessage && (
          <p id={errorId} role="alert" className="text-body-md text-danger-600">
            {errorMessage}
          </p>
        )}
        {notice && (
          <p role="status" className="text-body-md text-brand-600">
            {notice}
          </p>
        )}
      </div>

      <p className="text-muted-foreground text-[14px] font-medium">
        Did not get it? Check the address, then{" "}
        <button
          type="button"
          aria-disabled={resendUnavailable || undefined}
          onClick={handleResend}
          className="font-semibold underline decoration-solid text-brand-600 hover:text-brand-700 aria-disabled:cursor-not-allowed aria-disabled:opacity-70"
        >
          {isResending ? (
            <span className="inline-flex items-center gap-1">
              <LoadingSpinner className="h-4 w-4" />
              Sending a new code
            </span>
          ) : remaining > 0 ? (
            `send a new code in ${remaining}s`
          ) : (
            "send a new code"
          )}
        </button>
      </p>

      <div className="flex gap-3 mt-2">
        <Button isPrimary={false} onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          aria-disabled={isSubmitting || undefined}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        >
          {isSubmitting && <LoadingSpinner className="size-4" />}
          {isSubmitting ? "Confirming email" : "Confirm email"}
        </Button>
      </div>
    </form>
  );
}
