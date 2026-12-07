import { useId, useState, type ReactNode } from "react";
import clsx from "clsx";

const inputClass = "field-control w-full font-normal text-ink placeholder:text-ink-placeholder";

/** Ids of the hint and the error, for aria-describedby. */
function describedBy(id: string, hint: ReactNode, error: string | undefined) {
  return [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
}

function Messages({ id, hint, error }: { id: string; hint?: ReactNode; error?: string }) {
  return (
    <>
      {hint && (
        <span id={`${id}-hint`} className="text-sm font-normal text-ink-muted">
          {hint}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} role="alert" className="text-sm font-normal text-danger-700">
          {error}
        </span>
      )}
    </>
  );
}

function Label({ htmlFor, label, optional }: { htmlFor: string; label: string; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="font-medium text-ink">
      {label}
      {optional && <span className="font-normal text-ink-muted"> (optional)</span>}
    </label>
  );
}

interface BaseProps {
  /** Used as the input's id, so the page can focus the first error. */
  name: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
}

export function InputField({
  name,
  label,
  value,
  onChange,
  error,
  hint,
  optional,
  type = "text",
  disabled,
  maxLength,
  placeholder,
}: BaseProps & {
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "url" | "date";
  disabled?: boolean;
  maxLength?: number;
  placeholder?: string;
}) {
  const id = `opportunity-${name}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} label={label} optional={optional} />
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        disabled={disabled}
        maxLength={maxLength}
        placeholder={placeholder}
        required={!optional}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        onChange={(e) => onChange(e.target.value)}
        className={clsx(inputClass, "disabled:opacity-60", error && "!border-danger-600")}
      />
      <Messages id={id} hint={hint} error={error} />
    </div>
  );
}

export function TextAreaInput({
  name,
  label,
  value,
  onChange,
  error,
  hint,
  optional,
  rows = 4,
}: BaseProps & { value: string; onChange: (value: string) => void; rows?: number }) {
  const id = `opportunity-${name}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} label={label} optional={optional} />
      <textarea
        id={id}
        name={name}
        value={value}
        rows={rows}
        required={!optional}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        onChange={(e) => onChange(e.target.value)}
        className={clsx(inputClass, "resize-y", error && "!border-danger-600")}
      />
      <Messages id={id} hint={hint} error={error} />
    </div>
  );
}

export function NativeSelectField<T extends string>({
  name,
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  hint,
}: BaseProps & {
  value: T | "";
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  placeholder?: string;
}) {
  const id = `opportunity-${name}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} label={label} />
      <select
        id={id}
        name={name}
        value={value}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        onChange={(e) => onChange(e.target.value as T)}
        className={clsx(inputClass, error && "!border-danger-600")}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Messages id={id} hint={hint} error={error} />
    </div>
  );
}

export function CheckboxField({
  name,
  label,
  checked,
  onChange,
  hint,
}: Omit<BaseProps, "error" | "optional"> & { checked: boolean; onChange: (checked: boolean) => void }) {
  const id = `opportunity-${name}`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex items-center gap-2 text-ink">
        <input
          id={id}
          name={name}
          type="checkbox"
          checked={checked}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => onChange(e.target.checked)}
          className="size-4 accent-brand-600"
        />
        {label}
      </label>
      <Messages id={id} hint={hint} />
    </div>
  );
}

/** Ticks careers from a filterable list. Linked careers missing from `careers` still show. */
export function CareerPicker({
  careers,
  value,
  onChange,
  error,
  hint,
  loading,
  loadError,
}: {
  careers: { id: string; title: string }[];
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
  hint?: ReactNode;
  loading?: boolean;
  loadError?: boolean;
}) {
  const [query, setQuery] = useState("");
  const uid = useId();
  const id = "opportunity-careerIds";
  const q = query.trim().toLowerCase();
  const shown = careers.filter((c) => !q || c.title.toLowerCase().includes(q));
  const titles = new Map(careers.map((c) => [c.id, c.title]));

  return (
    <fieldset
      className="flex flex-col gap-3"
      aria-describedby={describedBy(id, hint, error)}
    >
      <legend className="font-medium text-ink">
        Linked careers <span className="font-normal text-ink-muted">(optional for a draft)</span>
      </legend>
      <Messages id={id} hint={hint} />

      {value.length > 0 && (
        <p className="text-sm text-ink">
          <span className="font-medium">{value.length} linked:</span>{" "}
          {value.map((careerId) => titles.get(careerId) ?? "A career no longer listed").join(", ")}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor={`${uid}-filter`} className="text-sm font-medium text-ink">
          Find a career
        </label>
        <input
          id={`${uid}-filter`}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={clsx(inputClass, "sm:w-80")}
        />
      </div>

      {loading ? (
        <p role="status" className="text-sm text-ink-muted">
          Loading careers...
        </p>
      ) : loadError ? (
        <p role="alert" className="text-sm text-danger-700">
          We couldn’t load the careers. Linked careers are kept as they are.
        </p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-ink-muted">No careers match “{query}”.</p>
      ) : (
        <ul
          id={id}
          tabIndex={-1}
          className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-lg border border-line p-2"
        >
          {shown.map((career) => (
            <li key={career.id}>
              <label className="flex items-center gap-2 rounded-md px-2 py-1.5 text-ink hover:bg-surface-muted">
                <input
                  type="checkbox"
                  checked={value.includes(career.id)}
                  onChange={(e) =>
                    onChange(
                      e.target.checked
                        ? [...value, career.id]
                        : value.filter((v) => v !== career.id),
                    )
                  }
                  className="size-4 accent-brand-600"
                />
                {career.title}
              </label>
            </li>
          ))}
        </ul>
      )}
      <Messages id={id} error={error} />
    </fieldset>
  );
}
