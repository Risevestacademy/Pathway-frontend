import { useState } from "react";
import { CAREER_INTERESTS_MAX, type UserProfile } from "../../../lib/api/users.api";
import { SkillsInput } from "../../catalog/components/SkillsInput";
import { useFields } from "../../catalog/hooks/useFields";
import { changedFields } from "../profile.utils";
import { EditableSection } from "./EditableSection";

/** The career fields the person is curious about, saved on the account. */
export function CareerInterestsCard({ profile }: { profile: UserProfile }) {
  const fields = useFields();
  const [draft, setDraft] = useState<string[]>([]);

  const savedInterests = profile.careerInterests ?? [];
  const saved = { careerInterests: savedInterests.map((field) => field.slug) };
  const options = (fields.data ?? []).map((field) => ({ value: field.slug, label: field.name }));

  return (
    <EditableSection
      title="Career interests"
      description="The fields you are curious about. We use them to suggest careers."
      what="your career interests"
      details={[
        {
          label: "Interests",
          value: savedInterests.length > 0 ? savedInterests.map((field) => field.name).join(", ") : null,
        },
      ]}
      formReady={Boolean(fields.data)}
      onStart={() => setDraft(saved.careerInterests)}
      getChanges={() => changedFields(saved, { careerInterests: draft })}
      form={
        fields.isError ? (
          <p role="alert" className="text-sm leading-5 text-danger-700">
            We could not load the list of fields.{" "}
            <button
              type="button"
              onClick={() => void fields.refetch()}
              className="focus-ring cursor-pointer font-medium underline"
            >
              Try again
            </button>
          </p>
        ) : (
          <SkillsInput
            values={draft}
            options={options}
            max={CAREER_INTERESTS_MAX}
            onChange={setDraft}
            disabled={!fields.data}
            noun="interests"
          />
        )
      }
    />
  );
}
