import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import type { SkillDto } from "../../../lib/api/skills.api";
import type { CareerSnapshotSkill } from "../careerBasics";

const IMPORTANCE = [
  { value: "REQUIRED", label: "Required" },
  { value: "NICE_TO_HAVE", label: "Nice to have" },
];

interface SkillsTabProps {
  skills: CareerSnapshotSkill[];
  /** Every skill there is; undefined while it loads or if it couldn’t. */
  catalogue: SkillDto[] | undefined;
  isError: boolean;
  onRetry: () => void;
  onChange: (skills: CareerSnapshotSkill[]) => void;
}

export function SkillsTab({ skills, catalogue, isError, onRetry, onChange }: SkillsTabProps) {
  const [adding, setAdding] = useState("");

  if (!catalogue) {
    return isError ? (
      <StateMessage
        kind="error"
        title="Couldn’t load the skills"
        body="Please try again."
        action={<Button onClick={onRetry}>Try again</Button>}
      />
    ) : (
      <StateMessage kind="loading" title="Loading skills" />
    );
  }

  const byId = new Map(catalogue.map((s) => [s.id, s]));
  const chosen = new Set(skills.map((s) => s.skillId));
  const available = catalogue
    .filter((s) => !chosen.has(s.id))
    .sort((a, b) => a.name.localeCompare(b.name));

  const add = () => {
    onChange([...skills, { skillId: adding, importance: "REQUIRED" }]);
    setAdding("");
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">Skills this career looks for</h2>
        <p className="mt-1 text-sm text-ink-muted">Learners self-check against these.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Skill to add"
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
          className="field-control w-full sm:w-72"
        >
          <option value="">Pick a skill</option>
          {available.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <Button disabled={!adding} onClick={add}>
          Add skill
        </Button>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line-strong">
        {skills.length === 0 ? (
          <StateMessage
            kind="empty"
            title="No skills yet"
            body="Add the skills learners should self-check against."
          />
        ) : (
          <ul className="divide-y divide-line">
            {skills.map((skill) => {
              const info = byId.get(skill.skillId);
              const name = info?.name ?? "Unknown skill";
              return (
                <li key={skill.skillId} className="flex flex-wrap items-center gap-3 px-6 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{name}</p>
                    {info?.description && (
                      <p className="text-sm text-ink-muted">{info.description}</p>
                    )}
                  </div>
                  <select
                    aria-label={`Importance of ${name}`}
                    value={skill.importance}
                    onChange={(e) =>
                      onChange(
                        skills.map((s) =>
                          s.skillId === skill.skillId ? { ...s, importance: e.target.value } : s,
                        ),
                      )
                    }
                    className="field-control w-40"
                  >
                    {IMPORTANCE.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <Button
                    isPrimary={false}
                    aria-label={`Remove ${name}`}
                    onClick={() => onChange(skills.filter((s) => s.skillId !== skill.skillId))}
                  >
                    Remove
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
