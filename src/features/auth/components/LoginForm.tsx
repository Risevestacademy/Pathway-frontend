import { Link } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import AuthLayout from "./AuthLayout";
import AuthGoogleButton from "./AuthGoogleButton";
import ResendCodeLink from "./ResendCodeLink";

interface LoginValues {
  email: string;
  password: string;
}

export default function LoginForm({
  onSubmit,
  onGoogleAuth,
  onResendCode,
}: {
  onSubmit: (values: LoginValues) => Promise<void>;
  onGoogleAuth: (idToken: string) => Promise<void>;
  onResendCode: (email: string) => Promise<void>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);

    try {
      await onSubmit({
        email: String(formData.get("email") ?? "").trim(),
        password: String(formData.get("password") ?? ""),
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "We couldn't log you in. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout variant="login">
      <form ref={formRef} className="space-y-3" onSubmit={handleSubmit} aria-labelledby="login-heading">
        <h1 id="login-heading" className="mb-8 text-center font-display text-xl font-semibold text-ink">Log in</h1>
        <label htmlFor="login-email" className="sr-only">Email address</label>
        <input id="login-email" name="email" type="email" required placeholder="Email address" className="auth-input" autoComplete="email" aria-invalid={errorMessage ? true : undefined} aria-describedby={errorMessage ? "login-error" : undefined} />
        <div className="relative">
          <label htmlFor="login-password" className="sr-only">Password</label>
          <input id="login-password" name="password" type={showPassword ? "text" : "password"} required placeholder="Password" className="auth-input pr-11" autoComplete="current-password" aria-invalid={errorMessage ? true : undefined} aria-describedby={errorMessage ? "login-error" : undefined} />
          <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)} className="focus-ring absolute inset-y-0 right-1 flex min-w-11 items-center justify-center rounded-lg text-grey-500">
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {errorMessage && (
          <p id="login-error" role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        )}
        <Link to="/reset-password" className="focus-ring inline-block rounded py-1 text-xs font-semibold text-brand-600 hover:underline">Forgot Password?</Link>
        <p className="text-xs text-grey-500">
          Never verified your email?{" "}
          <ResendCodeLink
            getEmail={() => String(new FormData(formRef.current ?? undefined).get("email") ?? "")}
            onResend={onResendCode}
          />
        </p>
        <Button type="submit" disabled={isSubmitting} className="mt-2 w-full">
          {isSubmitting ? "Logging in..." : "Log in"}
        </Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-grey-500">
        <span className="h-px flex-1 bg-grey-200" />
        OR
        <span className="h-px flex-1 bg-grey-200" />
      </div>
      <AuthGoogleButton onAuthenticate={onGoogleAuth} />
      <p className="mt-5 text-center text-xs text-grey-500">Don&apos;t have an account?{" "}
        <Link to="/signup" className="font-semibold text-brand-600 hover:underline">Create one</Link>
      </p>
      <p className="mt-5 text-center text-[11px] leading-4 text-grey-500">By signing in to Pathway, you agree to our Terms and{" "}<Link to="/privacy" className="focus-ring rounded font-semibold text-ink underline hover:text-brand-700">Privacy Policy</Link>.</p>
    </AuthLayout>
  );
}