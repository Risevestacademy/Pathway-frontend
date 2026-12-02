import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type StateMessageProps = {
  icon: LucideIcon;
  title: string;
  body?: string;
  action?: ReactNode;
  /** Errors are announced immediately; other states wait politely. */
  variant?: "info" | "error";
  /** 1 when the message is the whole page; 2 when it sits under the page's own h1. */
  headingLevel?: 1 | 2;
};

export default function StateMessage({
  icon: Icon,
  title,
  body,
  action,
  variant = "info",
  headingLevel = 1,
}: StateMessageProps) {
  const isError = variant === "error";
  const Heading = headingLevel === 1 ? "h1" : "h2";

  return (
    <div
      role={isError ? "alert" : "status"}
      className="flex flex-col items-center px-6 py-16 text-center"
    >
      <div
        className={`
          mb-4 grid size-12 place-items-center rounded-pill
          ${isError ? "bg-danger-50 text-danger-600" : "bg-brand-50 text-brand-600"}
        `}
      >
        <Icon className="size-6" aria-hidden />
      </div>
      <Heading className="font-display text-lg font-semibold text-ink">{title}</Heading>
      {body && <p className="mt-1 max-w-sm text-sm text-ink-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
