import { Link } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { EmailAlreadyRegisteredError } from "../../../lib/api/auth.api";
import AuthLayout from "./AuthLayout";
import AuthGoogleButton from "./AuthGoogleButton";

interface SignupValues {
  firstName: string;
  lastName?: string;
  email: string;
  password: string;
}

export default function SignupForm({
  onSubmit,
  onGoogleAuth,
}: {
  onSubmit: (values: SignupValues) => Promise<void>;
  onGoogleAuth: (idToken: string) => Promise<void>;
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [emailTaken, setEmailTaken] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);
  const errorFor = (invalid: boolean) =>
    invalid && errorMessage
      ? { "aria-invalid": true, "aria-describedby": "signup-error" }
      : {};

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setEmailTaken(false);
    setNameMissing(false);

    const form = event.currentTarget;
    const formData = new FormData(form);
    // `required` lets a name of only spaces through, and the backend needs a first name.
    const firstName = String(formData.get("firstName") ?? "").trim();
    const lastName = String(formData.get("lastName") ?? "").trim();
    if (!firstName) {
      setErrorMessage("Enter your first name.");
      setNameMissing(true);
      form.querySelector<HTMLInputElement>("#firstName")?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        firstName,
        ...(lastName && { lastName }),
        email: String(formData.get("email") ?? "").trim(),
        password: String(formData.get("password") ?? ""),
      });
    } catch (error) {
      setEmailTaken(error instanceof EmailAlreadyRegisteredError);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "We couldn't create your account. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout variant="signup">
      <form
        className="space-y-3"
        onSubmit={handleSubmit}
        aria-labelledby="signup-heading"
      >
        <h1
          id="signup-heading"
          className="mb-8 text-center font-display text-xl font-semibold text-ink"
        >
          Create an account
        </h1>
        <label htmlFor="firstName" className="sr-only">
          First name
        </label>
        <input
          id="firstName"
          name="firstName"
          type="text"
          required
          // The backend allows 100 characters for each name.
          maxLength={100}
          placeholder="First name"
          className="auth-input"
          autoComplete="given-name"
          {...errorFor(nameMissing)}
        />
        <label htmlFor="lastName" className="sr-only">
          Last name (optional)
        </label>
        <input
          id="lastName"
          name="lastName"
          type="text"
          maxLength={100}
          placeholder="Last name"
          className="auth-input"
          autoComplete="family-name"
        />
        <label htmlFor="signup-email" className="sr-only">
          Email address
        </label>
        <input
          id="signup-email"
          name="email"
          type="email"
          required
          placeholder="Email address"
          className="auth-input"
          autoComplete="email"
          {...errorFor(emailTaken)}
        />
        <div className="relative">
          <label htmlFor="signup-password" className="sr-only">
            Password
          </label>
          <input
            id="signup-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            placeholder="Password"
            className="auth-input pr-11"
            autoComplete="new-password"
            aria-describedby="signup-password-hint"
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((value) => !value)}
            className="focus-ring absolute inset-y-0 right-1 flex min-w-11 items-center justify-center rounded-lg text-grey-500"
          >
            {showPassword ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
        {/* Shown before submitting, so the rule isn't a surprise (WCAG 3.3.2). */}
        <p id="signup-password-hint" className="-mt-1 text-xs text-grey-500">
          At least 8 characters.
        </p>
        {errorMessage && (
          <p id="signup-error" role="alert" className="text-sm text-red-600">
            {errorMessage}
            {emailTaken && (
              <>
                {" "}
                <Link to="/login" className="font-semibold underline">
                  Log in instead
                </Link>
              </>
            )}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting} className="mt-2 w-full">
          {isSubmitting ? "Creating account..." : "Create account"}
        </Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-grey-500">
        <span className="h-px flex-1 bg-grey-200" />
        OR
        <span className="h-px flex-1 bg-grey-200" />
      </div>
      <AuthGoogleButton onAuthenticate={onGoogleAuth} />
      <p className="mt-5 text-center text-xs text-grey-500">
        Already have an account?{" "}
        <Link
          to="/login"
          className="font-semibold text-brand-600 hover:underline"
        >
          Sign in
        </Link>
      </p>
      <p className="mt-5 text-center text-[11px] leading-4 text-grey-500">
        By creating an account, you agree to our Terms and{" "}
        <Link to="/privacy" className="focus-ring rounded font-semibold text-ink underline hover:text-brand-700">
          Privacy Policy
        </Link>
        .
      </p>
    </AuthLayout>
  );
}
