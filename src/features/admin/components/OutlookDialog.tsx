import { useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import {
  DEMAND_LABEL,
  OUTLOOK_TYPE_LABEL,
  forType,
  type DemandLevel,
  type OutlookFields,
  type OutlookType,
} from "../careerOutlook";
import { SelectField, TextField } from "./FormFields";

const NONE = "none";

/** What each typed field must look like. Empty is always allowed. */
const NUMBER_FIELDS = {
  median: [/^\d+(\.\d+)?$/, "Use digits only, e.g. 86000."],
  percentile25: [/^\d+(\.\d+)?$/, "Use digits only, e.g. 64000."],
  percentile75: [/^\d+(\.\d+)?$/, "Use digits only, e.g. 112000."],
  growthPercent: [/^-?\d+(\.\d+)?$/, "Use a number, e.g. 8.5 or -2."],
  baseYear: [/^\d{4}$/, "Use a four-digit year."],
  projectedYear: [/^\d{4}$/, "Use a four-digit year."],
  baseValue: [/^\d+(\.\d+)?$/, "Use digits only."],
  projectedValue: [/^\d+(\.\d+)?$/, "Use digits only."],
} as const;

/** The fields kept as numbers rather than strings. */
const AS_NUMBER = ["baseYear", "baseValue", "projectedYear", "projectedValue"] as const;

type TextKey =
  | keyof typeof NUMBER_FIELDS
  | "geography"
  | "period"
  | "currency"
  | "payPeriod"
  | "grossOrNet"
  | "experienceLevel";

export function OutlookDialog({
  row,
  isNew,
  sources,
  onSave,
  onClose,
  onDelete,
}: {
  row: OutlookFields;
  isNew: boolean;
  sources: { id: string; name: string }[];
  onSave: (row: OutlookFields) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  const [type, setType] = useState(row.type);
  const [sourceId, setSourceId] = useState(row.sourceId);
  const [demandLevel, setDemandLevel] = useState(row.demandLevel);
  const [text, setText] = useState<Partial<Record<TextKey, string>>>({});
  const [attempted, setAttempted] = useState(false);

  const value = (key: TextKey) => text[key] ?? row[key]?.toString() ?? "";

  const problem = (key: TextKey) => {
    const typed = value(key).trim();
    if (key === "geography" || key === "period") {
      return typed ? undefined : "This is required.";
    }
    const rule = NUMBER_FIELDS[key as keyof typeof NUMBER_FIELDS];
    return rule && typed && !rule[0].test(typed) ? rule[1] : undefined;
  };

  const field = (key: TextKey, label: string, suggestions?: string[]) => (
    <TextField
      label={label}
      value={value(key)}
      onChange={(next) => setText((current) => ({ ...current, [key]: next }))}
      error={attempted ? problem(key) : undefined}
      suggestions={suggestions}
    />
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    const shown: TextKey[] = [
      "geography",
      "period",
      ...(type === "SALARY"
        ? (["median", "percentile25", "percentile75"] as const)
        : type === "EMPLOYMENT_GROWTH"
          ? (["growthPercent", ...AS_NUMBER] as const)
          : []),
    ];
    if (shown.some(problem)) return;

    const edited = Object.fromEntries(
      Object.entries(text).map(([key, typed]) => {
        const trimmed = typed.trim();
        if (!trimmed) return [key, null];
        const numeric = (AS_NUMBER as readonly string[]).includes(key);
        return [key, numeric ? Number(trimmed) : trimmed];
      }),
    );
    const next: OutlookFields = { ...row, ...edited, type, sourceId, demandLevel };
    // Only a new row can have changed type, leaving figures behind.
    onSave(isNew ? forType(next) : next);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={isNew ? "Add figures" : `Edit ${OUTLOOK_TYPE_LABEL[type].toLowerCase()} figures`}
    >
      <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
        {isNew && (
          <SelectField
            label="Kind of figures"
            value={type}
            onChange={(next) => setType(next as OutlookType)}
            options={Object.entries(OUTLOOK_TYPE_LABEL).map(([v, label]) => ({
              value: v,
              label,
            }))}
          />
        )}
        {field("geography", "Where")}
        {field("period", "Period")}
        <SelectField
          label="Source"
          value={sourceId ?? NONE}
          onChange={(next) => setSourceId(next === NONE ? null : next)}
          options={[
            { value: NONE, label: "No source" },
            ...sources.map((s) => ({ value: s.id, label: s.name })),
          ]}
        />

        {type === "SALARY" && (
          <>
            {field("median", "Median")}
            {field("percentile25", "25th percentile")}
            {field("percentile75", "75th percentile")}
            {field("currency", "Currency", ["NGN", "USD", "GBP", "EUR"])}
            {field("payPeriod", "Paid per", ["year", "month", "week", "day", "hour"])}
            {field("grossOrNet", "Gross or net", ["gross", "net"])}
            {field("experienceLevel", "Experience level")}
          </>
        )}
        {type === "EMPLOYMENT_GROWTH" && (
          <>
            {field("growthPercent", "Growth %")}
            {field("baseYear", "From year")}
            {field("baseValue", "Value then")}
            {field("projectedYear", "To year")}
            {field("projectedValue", "Projected value")}
          </>
        )}
        {type === "DEMAND" && (
          <SelectField
            label="Demand"
            value={demandLevel ?? NONE}
            onChange={(next) => setDemandLevel(next === NONE ? null : (next as DemandLevel))}
            options={[
              { value: NONE, label: "Not set" },
              ...Object.entries(DEMAND_LABEL).map(([v, label]) => ({ value: v, label })),
            ]}
          />
        )}

        <div className="flex flex-wrap gap-3">
          <Button type="submit">{isNew ? "Add figures" : "Save figures"}</Button>
          <Button isPrimary={false} onClick={onClose}>
            Cancel
          </Button>
          {!isNew && (
            <Button isPrimary={false} className="ml-auto !text-danger-700" onClick={onDelete}>
              Delete figures
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
