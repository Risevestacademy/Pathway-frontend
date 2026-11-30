import { useId } from "react";
import type { ReactNode } from "react";

export function ProfileSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3.5 rounded-[20px] border border-grey-100 bg-surface p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-lg leading-6 font-medium text-ink">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
