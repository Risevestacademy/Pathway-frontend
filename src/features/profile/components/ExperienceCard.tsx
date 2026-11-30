import { useId, useState } from "react";
import type { UserProfile } from "../../../lib/api/users.api";
import { OnboardingSelect } from "../../catalog/components/OnboardingSelect";
import { useOnboardingOptions } from "../../catalog/hooks/useOnboardingOptions";
import { NOT_SET, changedFields, fromSelect, withNotSet } from "../profile.utils";
import { EditableSection, ProfileField } from "./EditableSection";

/** Work experience and internships, saved on the account. */
export function ExperienceCard({ profile }: { profile: UserProfile }) {
  const id = useId();
  const options = useOnboardingOptions();
  const yearsOptions = options.data?.experienceOptions ?? [];
  const internshipOptions = options.data?.internshipOptions ?? [];
  const [years, setYears] = useState(NOT_SET);
  const [internships, setInternships] = useState(NOT_SET);

  const saved = {
    experienceYears: profile.experienceYears ?? null,
    internshipCount: profile.internshipCount ?? null,
  };
  const labelOf = (list: Array<{ value: string; label: string }>, value: string | null) =>
    list.find((option) => option.value === value)?.label ?? value;
  const placeholder = options.isError ? "Could not load the options" : "Choose";

  return (
    <EditableSection
      title="Experience"
      description="Internships, volunteering and projects all count."
      what="your experience"
      details={[
        { label: "Work experience", value: labelOf(yearsOptions, saved.experienceYears) },
        { label: "Internships", value: labelOf(internshipOptions, saved.internshipCount) },
      ]}
      formReady={Boolean(options.data)}
      onStart={() => {
        setYears(saved.experienceYears ?? NOT_SET);
        setInternships(saved.internshipCount ?? NOT_SET);
      }}
      getChanges={() =>
        changedFields(saved, {
          experienceYears: fromSelect(years),
          internshipCount: fromSelect(internships),
        })
      }
      form={
        <>
          <ProfileField id={`${id}-years`} label="Work experience">
            <OnboardingSelect
              id={`${id}-years`}
              placeholder={placeholder}
              value={years}
              onValueChange={setYears}
              options={withNotSet(yearsOptions)}
              disabled={!options.data}
              className="w-full"
            />
          </ProfileField>
          <ProfileField id={`${id}-internships`} label="Internships">
            <OnboardingSelect
              id={`${id}-internships`}
              placeholder={placeholder}
              value={internships}
              onValueChange={setInternships}
              options={withNotSet(internshipOptions)}
              disabled={!options.data}
              className="w-full"
            />
          </ProfileField>
        </>
      }
    />
  );
}
