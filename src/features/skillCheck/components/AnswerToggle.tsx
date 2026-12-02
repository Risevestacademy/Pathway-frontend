import clsx from "clsx";
import { Check } from "lucide-react";
import { ANSWER_LABELS } from "../skillCheck.copy";
import type { SkillAnswer } from "../skillCheck.types";

const OPTIONS: SkillAnswer[] = ["HAVE", "DONT_HAVE", "NOT_SURE"];

// The tint alone is too faint to see (WCAG 1.4.1, 1.4.11), so the chosen answer
// also gets an outline in its text colour and a check mark.
const SELECTED_STYLES: Record<SkillAnswer, string> = {
  HAVE: "bg-[#ccf4df] text-[#007739]",
  DONT_HAVE: "bg-[#fff1d7] text-[#8a6500]",
  NOT_SURE: "bg-grey-100 text-grey-600",
};

export function AnswerToggle({
  skillId,
  skillName,
  value,
  onChange,
}: {
  skillId: string;
  skillName: string;
  value: SkillAnswer | undefined;
  onChange: (answer: SkillAnswer) => void;
}) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="sr-only">{`Your answer for ${skillName}`}</legend>
      <div className="flex gap-0.5 rounded-[11px] border border-grey-100 bg-surface p-0.75">
        {OPTIONS.map((option) => (
          <label key={option} className="relative flex-1 cursor-pointer sm:flex-none">
            <input
              type="radio"
              name={`answer-${skillId}`}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="peer sr-only"
            />
            <span
              className={clsx(
                "flex cursor-pointer items-center justify-center gap-1 rounded-lg py-1.75 pr-3.5 pl-2.5 text-center text-sm leading-5 font-medium transition-colors duration-200 ease-out motion-reduce:transition-none",
                "peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-1",
                value === option
                  ? clsx(SELECTED_STYLES[option], "ring-1 ring-current ring-inset")
                  : "text-grey-500 hover:bg-grey-50",
              )}
            >
              {/* Always laid out, so choosing an answer doesn't shift the others. */}
              <Check
                aria-hidden
                strokeWidth={2.5}
                className={clsx("size-3.5 shrink-0", value !== option && "invisible")}
              />
              {ANSWER_LABELS[option]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
