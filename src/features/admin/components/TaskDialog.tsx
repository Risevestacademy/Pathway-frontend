import { useState, type FormEvent } from "react";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import type { TaskFields } from "../careerTasks";
import { TextAreaField, TextField } from "./FormFields";

const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

export function TaskDialog({
  task,
  isNew,
  onSave,
  onClose,
  onDelete,
}: {
  task: TaskFields;
  isNew: boolean;
  onSave: (task: TaskFields) => void;
  onClose: () => void;
  onDelete: () => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [goal, setGoal] = useState(task.goal);
  const [weeks, setWeeks] = useState(task.estimatedWeeks?.toString() ?? "");
  const [whatToMake, setWhatToMake] = useState(task.whatToMake.join("\n"));
  const [hints, setHints] = useState(task.hints.join("\n"));
  const [attempted, setAttempted] = useState(false);

  const badWeeks = weeks.trim() !== "" && !(Number(weeks) > 0);
  const missing = (value: string) =>
    attempted && !value.trim() ? "This is required." : undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    if (!title.trim() || !goal.trim() || badWeeks) return;
    onSave({
      ...task,
      title: title.trim(),
      goal: goal.trim(),
      estimatedWeeks: weeks.trim() ? Number(weeks) : null,
      whatToMake: lines(whatToMake),
      hints: lines(hints),
    });
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={isNew ? "Add a task" : "Edit task"}
    >
      <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
        <TextField label="Task title" value={title} onChange={setTitle} error={missing(title)} />
        <TextAreaField label="Goal" value={goal} onChange={setGoal} error={missing(goal)} />
        <TextField
          label="Estimated weeks"
          value={weeks}
          onChange={setWeeks}
          error={attempted && badWeeks ? "Use a number above 0, or leave it empty." : undefined}
        />
        <TextAreaField label="What to make, one per line" value={whatToMake} onChange={setWhatToMake} />
        <TextAreaField label="Hints, one per line" value={hints} onChange={setHints} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit">{isNew ? "Add task" : "Save task"}</Button>
          <Button isPrimary={false} onClick={onClose}>
            Cancel
          </Button>
          {!isNew && (
            <Button isPrimary={false} className="ml-auto !text-danger-700" onClick={onDelete}>
              Delete task
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
