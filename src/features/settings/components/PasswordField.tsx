import { useId, useState, type Ref } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "cn";

/** A labelled password box with a show/hide button, a hint and an error under it. */
export default function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  error,
  hint,
  inputRef,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  error?: string | null;
  hint?: string;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-medium text-body-md leading-[100%]">
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type={visible ? "text" : "password"}
          required
          aria-required
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          autoComplete={autoComplete}
          placeholder="********"
          className={cn(
            "auth-input pr-11",
            error && "border-danger-600 focus:border-danger-600 focus:ring-danger-600/20",
          )}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          onClick={() => setVisible((current) => !current)}
          className="focus-ring absolute inset-y-0 right-1 flex min-w-11 items-center justify-center rounded-lg text-grey-500"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {hint && (
        <p id={hintId} className="text-[13px] font-medium text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-[14px] text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
