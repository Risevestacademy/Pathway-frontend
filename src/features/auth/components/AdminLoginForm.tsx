import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import clsx from "clsx";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { InvalidCredentialsError, StaffAccessError } from "../../../lib/api/auth.api";

const input = "auth-input h-12";

function Notice({
  tone,
  title,
  children,
}: {
  tone: "danger" | "warning";
  title: string;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={clsx(
        "flex gap-3 rounded-2xl p-4 text-left",
        tone === "danger" ? "bg-danger-50" : "bg-warning-50",
      )}
    >
      <span
        aria-hidden
        className={clsx(
          "grid size-6 shrink-0 place-items-center rounded-full text-sm font-bold text-white",
          tone === "danger" ? "bg-danger-600" : "bg-warning-700",
        )}
      >
        !
      </span>
      <div>
        <p className="text-sm font-medium text-ink">{title}</p>
        <p className="mt-1 text-sm text-grey-600">{children}</p>
      </div>
    </div>
  );
}

/** Log in to the content admin. Accounts come from invites, so there is nothing to sign up for. */
export default function AdminLoginForm({
  signedOut,
  onSubmit,
}: {
  /** Their admin session ended and they were sent here. */
  signedOut: boolean;
  onSubmit: (values: { email: string; password: string }) => Promise<void>;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const wrongPassword = error instanceof InvalidCredentialsError;
  const noAccess = error instanceof StaffAccessError;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      await onSubmit({
        email: String(formData.get("email") ?? "").trim(),
        password: String(formData.get("password") ?? ""),
      });
    } catch (thrown) {
      setError(thrown instanceof Error ? thrown : new Error("We couldn't log you in."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit} aria-labelledby="login-heading">
      <header className="mb-4 text-center">
        <h1 id="login-heading" className="font-display text-2xl font-medium text-ink">
          Log in to content admin
        </h1>
        <p className="mt-2 text-sm text-grey-600">For invited editors and reviewers.</p>
      </header>

      {noAccess ? (
        <Notice tone="danger" title="This account does not have admin access">
          Content admin is by invite only. Your learner account is not affected.
        </Notice>
      ) : (
        signedOut &&
        !error && (
          <Notice tone="warning" title="You were signed out">
            Your admin session ended. Log in again to carry on.
          </Notice>
        )
      )}

      <label htmlFor="login-email" className="sr-only">
        Work email
      </label>
      <input
        id="login-email"
        name="email"
        type="email"
        required
        placeholder="Work email"
        className={input}
        autoComplete="email"
      />

      <div>
        <div className="relative">
          <label htmlFor="login-password" className="sr-only">
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            placeholder="Password"
            className={clsx(input, "pr-11", wrongPassword && "border-danger-600!")}
            autoComplete="current-password"
            aria-invalid={wrongPassword || undefined}
            aria-describedby={wrongPassword ? "login-error" : undefined}
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((value) => !value)}
            className="focus-ring absolute inset-y-0 right-1 flex min-w-11 items-center justify-center rounded-lg text-grey-500"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {error && !noAccess && (
          <p id="login-error" role="alert" className="mt-2 text-sm text-danger-700">
            {wrongPassword
              ? "That email or password is not right. Try again, or reset it."
              : error.message}
          </p>
        )}
      </div>

      <Link
        to="/reset-password"
        className="focus-ring w-fit rounded text-sm font-medium text-brand-600 hover:underline"
      >
        Forgot Password?
      </Link>

      <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 w-full">
        {isSubmitting ? "Logging in..." : "Log in"}
      </Button>

      <p className="mt-2 text-center text-sm text-grey-600">
        No admin account? <span className="font-medium text-brand-600">Ask an admin for an invite.</span>
      </p>
      <p className="text-center text-sm text-grey-600">
        By signing in to Pathway, you agree to our{" "}
        <span className="font-medium text-ink">Terms and Privacy Policy.</span>
      </p>
    </form>
  );
}
