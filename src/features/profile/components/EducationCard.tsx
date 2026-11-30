import { useId, useState } from "react";
import type { UserProfile } from "../../../lib/api/users.api";
import { OnboardingSelect } from "../../catalog/components/OnboardingSelect";
import { useOnboardingOptions } from "../../catalog/hooks/useOnboardingOptions";
import { NOT_SET, changedFields, fromSelect, fromText, withNotSet } from "../profile.utils";
import { EditableSection, ProfileField } from "./EditableSection";

const TEXT_MAX_LENGTH = 200;

/** Level of study, course and school, saved on the account. */
export function EducationCard({ profile }: { profile: UserProfile }) {
  const id = useId();
  const options = useOnboardingOptions();
  const levels = options.data?.educationLevels ?? [];
  const [level, setLevel] = useState(NOT_SET);
  const [course, setCourse] = useState("");
  const [institution, setInstitution] = useState("");

  const saved = {
    educationLevel: profile.educationLevel ?? null,
    courseOfStudy: profile.courseOfStudy ?? null,
    institution: profile.institution ?? null,
  };
  const levelLabel = levels.find((option) => option.value === saved.educationLevel)?.label ?? saved.educationLevel;

  return (
    <EditableSection
      title="Education"
      description="Your level of study, course and school."
      what="your education"
      details={[
        { label: "Level", value: levelLabel },
        { label: "Course", value: saved.courseOfStudy },
        { label: "School", value: saved.institution },
      ]}
      formReady={Boolean(options.data)}
      onStart={() => {
        setLevel(saved.educationLevel ?? NOT_SET);
        setCourse(saved.courseOfStudy ?? "");
        setInstitution(saved.institution ?? "");
      }}
      getChanges={() =>
        changedFields(saved, {
          educationLevel: fromSelect(level),
          courseOfStudy: fromText(course),
          institution: fromText(institution),
        })
      }
      form={
        <>
          <ProfileField id={`${id}-level`} label="Level of study">
            <OnboardingSelect
              id={`${id}-level`}
              placeholder={options.isError ? "Could not load the levels" : "Choose a level"}
              value={level}
              onValueChange={setLevel}
              options={withNotSet(levels)}
              disabled={!options.data}
              className="w-full"
            />
          </ProfileField>
          <ProfileField id={`${id}-course`} label="Course of study">
            <input
              id={`${id}-course`}
              value={course}
              maxLength={TEXT_MAX_LENGTH}
              placeholder="e.g. Computer Science"
              onChange={(event) => setCourse(event.target.value)}
              className="field-control min-h-12 w-full text-sm font-medium text-ink"
            />
          </ProfileField>
          <ProfileField id={`${id}-school`} label="School">
            <input
              id={`${id}-school`}
              value={institution}
              maxLength={TEXT_MAX_LENGTH}
              placeholder="e.g. University of Lagos"
              autoComplete="organization"
              onChange={(event) => setInstitution(event.target.value)}
              className="field-control min-h-12 w-full text-sm font-medium text-ink"
            />
          </ProfileField>
        </>
      }
    />
  );
}
