import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** A danger message with an optional list of what to fix, announced when it appears. */
export function OpportunityErrorAlert({
  title,
  message,
  problems = [],
  actions,
}: {
  title: string;
  message: string;
  problems?: string[];
  actions?: ReactNode;
}) {
  return (
    <div role="alert" className="flex gap-3 rounded-3xl bg-danger-50 p-4">
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-lg bg-danger-600 text-white"
      >
        <CircleAlert className="size-5" />
      </span>
      <div className="text-ink">
        <p className="font-medium">{title}</p>
        <p className="mt-0.5">{message}</p>
        {problems.length > 0 && (
          <ul className="mt-2 list-disc pl-5">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        )}
        {actions && <div className="mt-3 flex gap-3">{actions}</div>}
      </div>
    </div>
  );
}
