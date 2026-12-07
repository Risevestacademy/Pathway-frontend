import { useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import {
  EMAIL_CHANGE_CODE_MINUTES,
  requestEmailChange,
  type AccountUser,
} from "@/lib/api/account.api";
import { useAuthStore } from "@/lib/stores/authStore";
import { signInAgain, updateStoredUser, useEndLocalSession } from "../accountSession";
import { getPendingEmailChange } from "../pendingEmailChange";
import DialogOutcome from "./DialogOutcome";
import InputNewEmail from "./InputNewEmail";
import VerifyEmailChange from "./VerifyEmailChange";

type Step =
  | { name: "email"; email?: string }
  | { name: "code"; email: string }
  | { name: "done" | "signed-out"; email: string };

const TITLES: Record<Step["name"], string> = {
  email: "Change your email",
  code: "Check your inbox",
  done: "Email changed",
  "signed-out": "Email changed",
};

/**
 * Two steps: the new address and the password, then the code sent to that
 * address. Confirming moves the account and ends every session on the
 * backend, so the dialog signs in again with the new address to keep the
 * person signed in here.
 */
export default function ChangeEmailDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const userId = useAuthStore((state) => state.user?.id);
  const [step, setStep] = useState<Step>(() => {
    const pending = userId ? getPendingEmailChange(userId) : null;
    return pending ? { name: "code", email: pending } : { name: "email" };
  });
  const [busy, setBusy] = useState(false);
  // Kept in memory only, to resend the code and to sign in again at the end.
  // After a reload it's gone: resending then asks for it again.
  const password = useRef<string | null>(null);
  const [canResend, setCanResend] = useState(false);
  const endSession = useEndLocalSession();

  const close = () => {
    if (busy) return;
    if (step.name === "signed-out") {
      void endSession("login");
      return;
    }
    password.current = null;
    setCanResend(false);
    setStep({ name: "email" });
    onClose();
  };

  const handleVerified = async (user: AccountUser) => {
    const currentPassword = password.current;
    password.current = null;
    const staySignedIn = currentPassword ? await signInAgain(user.email, currentPassword) : false;
    if (!staySignedIn) updateStoredUser({ email: user.email });
    setStep({ name: staySignedIn ? "done" : "signed-out", email: user.email });
  };

  const resend = async (email: string) => {
    if (!password.current) throw new Error("No password to resend with");
    await requestEmailChange({ newEmail: email, currentPassword: password.current });
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={TITLES[step.name]}
      description={
        step.name === "email"
          ? "We will send a code to the new address to confirm it."
          : step.name === "code"
            ? `We sent a 6-digit code to ${step.email}. Enter it within ${EMAIL_CHANGE_CODE_MINUTES} minutes to confirm your new email.`
            : undefined
      }
    >
      {open && step.name === "email" && (
        <InputNewEmail
          initialEmail={step.email}
          onClose={close}
          onCodeSent={(email, currentPassword) => {
            password.current = currentPassword;
            setCanResend(true);
            setStep({ name: "code", email });
          }}
        />
      )}
      {open && step.name === "code" && (
        <VerifyEmailChange
          onClose={close}
          onBusyChange={setBusy}
          onVerified={handleVerified}
          onResend={canResend ? () => resend(step.email) : undefined}
          onStartAgain={() => setStep({ name: "email", email: step.email })}
        />
      )}
      {open && step.name === "done" && (
        <DialogOutcome
          message={`Your account email is now ${step.email}. Use it next time you sign in.`}
          action="Done"
          onAction={close}
        />
      )}
      {open && step.name === "signed-out" && (
        <DialogOutcome
          message={`Your account email is now ${step.email}. Sign in again with it to carry on.`}
          action="Sign in again"
          onAction={() => void endSession("login")}
        />
      )}
    </Modal>
  );
}
