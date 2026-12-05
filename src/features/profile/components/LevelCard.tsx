import { useId, useState } from "react";
import type { UserProfile } from "../../../lib/api/users.api";
import { useSession } from "../../../lib/stores/session";
import { CAREER_LEVELS, type CareerLevel } from "../../../types/career.types";
import { fromApiLevel, toApiLevel } from "../../catalog/catalog.types";
import { useUpdateProfile } from "../hooks/useUpdateProfile";
import { sectionSaveError } from "../profile.utils";
import { ProfileSection } from "./ProfileSection";

/** The level saved on the account. Choosing one saves it straight away. */
export function LevelCard({ profile }: { profile: UserProfile }) {
  const groupName = useId();
  const update = useUpdateProfile();
  const setSessionLevel = useSession((state) => state.setLevel);
  const saved = fromApiLevel(profile.careerStage);
  // The choice being saved, so the radios follow the click before the server answers.
  const [pending, setPending] = useState<CareerLevel | null>(null);
  const level = update.isPending ? pending : saved;

  const choose = (next: CareerLevel) => {
    if (next === saved || update.isPending) return;
    setPending(next);
    update.mutate(
      { careerStage: toApiLevel(next) },
      // The catalogue filters by the level too, so it follows the profile.
      { onSuccess: () => setSessionLevel(next) },
    );
  };

  return (
    <ProfileSection title="Level">
      <div role="radiogroup" aria-label="Level" className="flex flex-wrap gap-2.5">
        {CAREER_LEVELS.map((option) => (
          <label key={option.id} className="cursor-pointer">
            <input
              type="radio"
              name={groupName}
              value={option.id}
              checked={level === option.id}
              disabled={update.isPending}
              onChange={() => choose(option.id)}
              className="peer sr-only"
            />
            <span className="flex rounded-[20px] border border-grey-200 bg-surface px-3.5 py-2 text-sm leading-5 font-medium text-grey-600 transition-colors duration-200 hover:bg-grey-50 peer-checked:border-brand-500 peer-checked:bg-brand-100 peer-checked:text-brand-700 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2 peer-disabled:cursor-wait motion-reduce:transition-none">
              {option.label}
            </span>
          </label>
        ))}
      </div>
      {update.isError && (
        <p role="alert" className="text-sm leading-5 text-danger-700">
          {sectionSaveError(update.error, "your level")}
        </p>
      )}
      {/* Always mounted, so screen readers hear the message when it appears. */}
      <p role="status" className={update.isSuccess ? "text-sm leading-5 text-success-700" : "sr-only"}>
        {update.isSuccess ? "Level saved." : ""}
      </p>
      <p className="text-xs leading-4 font-medium text-grey-500">
        You can change this any time. It does not change career outlook information.
      </p>
    </ProfileSection>
  );
}
