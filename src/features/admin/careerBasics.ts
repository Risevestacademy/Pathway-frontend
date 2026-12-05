/** The basic career fields: the CAREER snapshot of an edit session. */

export interface CareerSnapshotCareer {
  title: string;
  slug: string;
  description: string;
  roleSummary: string | null;
  fieldId: string;
  /** e.g. "RECENT_GRAD". */
  targetLevels: string[];
  exampleActivities: string[];
  typicalEducationNote: string | null;
  certificationsNote: string | null;
}

export interface CareerSnapshotSkill {
  skillId: string;
  /** "REQUIRED" or "NICE_TO_HAVE". */
  importance: string;
}

export interface CareerSnapshot {
  schemaVersion: 1;
  career: CareerSnapshotCareer;
  /** The whole list: a skill left out is removed from the career. */
  skills: CareerSnapshotSkill[];
}

/** The same fields as the inputs hold them. */
export interface CareerBasicsForm {
  title: string;
  slug: string;
  description: string;
  roleSummary: string;
  fieldId: string;
  targetLevels: string[];
  /** One per line. */
  exampleActivities: string;
  typicalEducationNote: string;
  certificationsNote: string;
}

export type CareerBasicsErrors = Partial<Record<keyof CareerBasicsForm, string>>;

const lines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

export function toBasicsForm(career: CareerSnapshotCareer): CareerBasicsForm {
  return {
    ...career,
    roleSummary: career.roleSummary ?? "",
    exampleActivities: career.exampleActivities.join("\n"),
    typicalEducationNote: career.typicalEducationNote ?? "",
    certificationsNote: career.certificationsNote ?? "",
  };
}

export function toCareerSnapshot(
  form: CareerBasicsForm,
  skills: CareerSnapshotSkill[],
): CareerSnapshot {
  return {
    schemaVersion: 1,
    career: {
      title: form.title.trim(),
      slug: form.slug.trim(),
      description: form.description.trim(),
      roleSummary: form.roleSummary.trim() || null,
      fieldId: form.fieldId,
      targetLevels: form.targetLevels,
      exampleActivities: lines(form.exampleActivities),
      typicalEducationNote: form.typicalEducationNote.trim() || null,
      certificationsNote: form.certificationsNote.trim() || null,
    },
    skills,
  };
}

const MAX_ACTIVITIES = 20;

/** The server's limits. A draft isn't saved until these pass. */
export function validateBasics(form: CareerBasicsForm): CareerBasicsErrors {
  const errors: CareerBasicsErrors = {};
  const check = (key: keyof CareerBasicsForm, label: string, max: number, required = false) => {
    const length = (form[key] as string).trim().length;
    if (required && length === 0) errors[key] = `Add the ${label}.`;
    else if (length > max) errors[key] = `Keep the ${label} to ${max} characters or fewer.`;
  };

  check("title", "title", 120, true);
  check("slug", "slug", 100, true);
  check("description", "summary", 300, true);
  check("roleSummary", "role summary", 2000);
  check("typicalEducationNote", "education note", 2000);
  check("certificationsNote", "certifications note", 2000);
  if (!form.fieldId) errors.fieldId = "Pick a field.";
  if (lines(form.exampleActivities).length > MAX_ACTIVITIES) {
    errors.exampleActivities = `List no more than ${MAX_ACTIVITIES} activities.`;
  }
  return errors;
}
