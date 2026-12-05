import type { ReactNode } from "react";
import { useFields } from "../../catalog/hooks/useFields";
import { TARGET_LEVEL_OPTIONS } from "../adminCareers.types";
import type { CareerBasicsErrors, CareerBasicsForm } from "../careerBasics";
import { SelectField, TextAreaField, TextField } from "./FormFields";

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-line-strong p-6">
      <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

interface DetailsTabProps {
  basics: CareerBasicsForm;
  errors: CareerBasicsErrors;
  onChange: (patch: Partial<CareerBasicsForm>) => void;
}

export function DetailsTab({ basics, errors, onChange }: DetailsTabProps) {
  const fields = useFields();
  const { targetLevels } = basics;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card title="Details">
        <TextField
          label="Career title"
          value={basics.title}
          error={errors.title}
          onChange={(title) => onChange({ title })}
        />
        <TextField
          label="Slug"
          value={basics.slug}
          error={errors.slug}
          hint="Used in the career’s web address."
          onChange={(slug) => onChange({ slug })}
        />
        <TextField
          label="One-line summary"
          value={basics.description}
          error={errors.description}
          onChange={(description) => onChange({ description })}
        />
        <SelectField
          label="Field"
          value={basics.fieldId}
          error={errors.fieldId}
          placeholder={fields.isError ? "Couldn’t load the fields" : "Pick a field"}
          options={(fields.data ?? []).map((f) => ({ value: f.id, label: f.name }))}
          onChange={(fieldId) => onChange({ fieldId })}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="font-medium text-ink">Who it’s for</legend>
          {TARGET_LEVEL_OPTIONS.map(({ value, label }) => (
            <label key={value} className="flex items-center gap-2 text-ink">
              <input
                type="checkbox"
                checked={targetLevels.includes(value)}
                onChange={() =>
                  onChange({
                    targetLevels: targetLevels.includes(value)
                      ? targetLevels.filter((l) => l !== value)
                      : [...targetLevels, value],
                  })
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
      </Card>

      <Card title="About the role">
        <TextAreaField
          label="Role summary"
          value={basics.roleSummary}
          error={errors.roleSummary}
          onChange={(roleSummary) => onChange({ roleSummary })}
        />
        <TextAreaField
          label="Example activities (one per line)"
          value={basics.exampleActivities}
          error={errors.exampleActivities}
          onChange={(exampleActivities) => onChange({ exampleActivities })}
        />
        <TextAreaField
          label="Typical education"
          value={basics.typicalEducationNote}
          error={errors.typicalEducationNote}
          onChange={(typicalEducationNote) => onChange({ typicalEducationNote })}
        />
        <TextAreaField
          label="Certifications"
          value={basics.certificationsNote}
          error={errors.certificationsNote}
          onChange={(certificationsNote) => onChange({ certificationsNote })}
        />
      </Card>
    </div>
  );
}
