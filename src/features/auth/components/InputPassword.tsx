import inputIcon from "@/assets/icons/input-icon.svg";
import { Button } from "@/components/ui/Button";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { PasswordResetError } from "@/lib/api/auth.api";
import { validatePasswordMatch } from "@/lib/validation/auth.schema";
import { useConfirmResetPassword } from "../hooks/useResetPassword";
import { Link } from "@tanstack/react-router";

export default function InputPassword({
  setisPasswordChanged,
  token = "",
}: {
  setisPasswordChanged: (changed: boolean) => void;
  token: string | undefined;
}) {
  const [password1, setPassword1] = useState("");
  const [password2, setPassword2] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState<string[]>([]);
  const errorId = useId();
  const errorProps =
    error.length > 0 ? { "aria-invalid": true, "aria-describedby": errorId } : {};

  const { mutate: confirmResetPassword, isPending } = useConfirmResetPassword();

  const handleChange1 = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextPassword = e.target.value;
    setPassword1(nextPassword);
    setError([]);
  };

  const handleChange2 = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextConfirmation = e.target.value;
    setPassword2(nextConfirmation);
    setError([]);
  };

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!token) {
      setError(["This reset link is invalid or has expired"]);
      return;
    }

    if (!password1 || !password2) {
      setError(["Please enter and confirm your password"]);
      return;
    }

    const passwordMatchError = validatePasswordMatch(password1, password2);
    if (passwordMatchError) {
      setError([passwordMatchError]);
      return;
    }

    if (password1.length < 8) {
      setError(["Password must be at least 8 characters long"]);
      return;
    }

    setError([]);
    confirmResetPassword(
      { newPassword: password1, token },
      {
        onError: (error) => {
          setError(
            error instanceof PasswordResetError
              ? error.messages
              : ["Failed to reset password"],
          );
        },
        onSuccess: () => {
          setisPasswordChanged(true);
        },
      },
    );
  };

  return (
    <div className="w-full max-w-93.75 flex flex-col items-center text-center animate-in fade-in slide-in-from-bottom-3 duration-500 ease-out motion-reduce:animate-none">
      <img alt="" src={inputIcon} />
      <div className="flex flex-col gap-2 pt-4 pb-7">
        <h1 className="font-display text-heading">Reset Password</h1>
        <p className="text-body-md text-grey-500">
          Your new password must be different from your old password
        </p>
      </div>

      <div className="w-full">
        <form onSubmit={handleSubmit} className="flex flex-col gap-6 pb-6">
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              aria-label="Password"
              {...errorProps}
              placeholder="Password"
              onChange={handleChange1}
              autoComplete="new-password"
              className="w-full px-3.5 py-2 pr-11 border border-grey-50 rounded-lg text-body-md placeholder:text-ink-muted focus:outline-none focus:border-brand-600"
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-grey-500 hover:text-grey-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded"
            >
              {showPassword ? (
                <EyeOff size={20} aria-hidden="true" />
              ) : (
                <Eye size={20} aria-hidden="true" />
              )}
            </button>
          </div>
          <div className="flex flex-col w-full">
            <div className="relative">
              <input
                type={showConfirmation ? "text" : "password"}
                name="confirm-password"
                aria-label="Confirm password"
                {...errorProps}
                placeholder="Confirm password"
                onChange={handleChange2}
                autoComplete="new-password"
                className="w-full px-3.5 py-2 pr-11 border border-grey-50 rounded-lg text-body-md placeholder:text-ink-muted focus:outline-none focus:border-brand-600"
              />
              <button
                type="button"
                aria-label={
                  showConfirmation
                    ? "Hide confirmed password"
                    : "Show confirmed password"
                }
                onClick={() => setShowConfirmation((visible) => !visible)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-grey-500 hover:text-grey-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 rounded"
              >
                {showConfirmation ? (
                  <EyeOff size={20} aria-hidden="true" />
                ) : (
                  <Eye size={20} aria-hidden="true" />
                )}
              </button>
            </div>
            {error.length > 0 && (
              <ul id={errorId} role="alert" className="text-danger-600 text-sm text-left">
                {error.map((message, index) => (
                  <li key={`${message}-${index}`}>
                    {message}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Button
            type="submit"
            className="w-full flex gap-2 items-center justify-center"
            disabled={isPending}
          >
            <span>Reset password</span>
            {isPending && (
              <LoadingSpinner className="ml-2 h-5 w-5 text-white" />
            )}
          </Button>
        </form>
        <p className="text-body-md text-grey-500">
          Need to request another mail?{" "}
          <Link
            to="/reset-password"
            className="font-semibold text-brand-600 hover:text-brand-700"
          >
            Request email
          </Link>
        </p>
      </div>
    </div>
  );
}
