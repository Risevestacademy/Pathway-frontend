import clsx from "clsx";
import { getAreaProgress } from "../skillCheck.utils";
import type { AreaGroup } from "../skillCheck.utils";
import type { SkillAnswerMap } from "../skillCheck.types";

export function AreaNav({
  groups,
  answers,
  activeAreaId,
  onSelect,
}: {
  groups: AreaGroup[];
  answers: SkillAnswerMap;
  activeAreaId: string;
  onSelect: (areaId: string) => void;
}) {
  return (
    <nav
      aria-label="Pathway stages"
      className="min-w-0 rounded-[18px] border border-grey-100 bg-surface p-3 lg:w-[300px] lg:shrink-0"
    >
      <ul className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
        {groups.map(({ area, skills }) => {
          const progress = getAreaProgress(skills, answers);
          const isActive = area.id === activeAreaId;
          return (
            <li key={area.id} className="shrink-0 lg:shrink">
              <button
                type="button"
                aria-current={isActive ? "true" : undefined}
                onClick={() => onSelect(area.id)}
                className={clsx(
                  "focus-ring flex min-h-10 w-full cursor-pointer items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left text-sm leading-5 transition-colors duration-200 ease-out motion-reduce:transition-none",
                  isActive
                    ? "bg-brand-100 text-brand-700"
                    : "bg-canvas text-ink hover:bg-grey-100",
                )}
              >
                {/* Long names wrap in the desktop column; the count never does. */}
                <span className="min-w-0 font-medium whitespace-nowrap lg:whitespace-normal">
                  {area.name}
                </span>
                <span
                  className={clsx(
                    "shrink-0 whitespace-nowrap tabular-nums",
                    isActive ? "text-brand-700" : "text-grey-600",
                  )}
                >
                  {progress.answered} of {progress.total}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
