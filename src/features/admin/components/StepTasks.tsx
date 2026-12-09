import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import { fetchPathwayTask, fetchPathwayTasks } from "../../../lib/api/pathwayTasks.api";
import { queryKeys } from "../../../lib/queryKeys";
import { isTempId } from "../careerRoadmap";
import type { TaskEdits, TaskFields } from "../careerTasks";
import { isDeleted } from "../keyedEdits";
import { TaskDialog } from "./TaskDialog";

type Editing = { id: string; value: TaskFields; isNew: boolean } | null;

/** The tasks of one step, with the draft's changes on top. */
export function StepTasks({
  pathwayId,
  stepId,
  edits,
  nextId,
  onChange,
}: {
  /** The live pathway, if there is one. */
  pathwayId: string | undefined;
  stepId: string;
  edits: TaskEdits;
  /** The temp id the next new task gets. */
  nextId: string;
  onChange: (edits: TaskEdits) => void;
}) {
  const [editing, setEditing] = useState<Editing>(null);
  const isNewStep = isTempId(stepId);

  const query = useQuery({
    queryKey: queryKeys.admin.careers.tasks(pathwayId ?? ""),
    queryFn: () => fetchPathwayTasks(pathwayId ?? ""),
    enabled: Boolean(pathwayId) && !isNewStep,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
  const liveStep = query.data?.stages.flatMap((s) => s.steps).find((s) => s.id === stepId);
  // The reads don't give a task's order, so its place in the list stands for it.
  const live = (liveStep?.tasks ?? []).map((task, i) => ({ ...task, order: i + 1 }));

  // The list leaves out what to make and the hints, so they're loaded on edit.
  const load = useMutation({
    mutationFn: async (task: (typeof live)[number]) => {
      const detail = await fetchPathwayTask(pathwayId ?? "", task.id);
      if (!detail) throw new Error("We couldn’t load this task, so it can’t be edited.");
      return {
        title: detail.title,
        goal: detail.goal,
        estimatedWeeks: detail.estimatedWeeks ?? null,
        order: task.order,
        whatToMake: detail.whatToMake,
        hints: detail.hints,
      };
    },
    onSuccess: (value, { id }) => setEditing({ id, value, isNew: false }),
  });

  if (!isNewStep && query.isPending && pathwayId) {
    return <p className="text-sm text-ink-muted">Loading tasks…</p>;
  }
  if (!isNewStep && !liveStep) {
    return (
      <p className="text-sm text-ink-muted">
        This step’s tasks can’t be loaded, so they can’t be edited. Steps without a stage don’t
        list their tasks yet.
      </p>
    );
  }

  const shown = [
    ...live.map((task) => {
      const edit = edits[task.id];
      return { id: task.id, edit, title: edit && !isDeleted(edit) ? edit.title : task.title };
    }),
    ...Object.entries(edits).flatMap(([id, edit]) =>
      isTempId(id) && !isDeleted(edit) && edit.stepId === stepId
        ? [{ id, edit, title: edit.title }]
        : [],
    ),
  ].filter(({ edit }) => !edit || !isDeleted(edit));

  const add = () => {
    const orders = [
      ...live.map((t) => t.order),
      ...Object.values(edits).flatMap((e) =>
        !isDeleted(e) && e.stepId === stepId ? [e.order] : [],
      ),
    ];
    setEditing({
      id: nextId,
      isNew: true,
      value: {
        stepId,
        title: "",
        goal: "",
        estimatedWeeks: null,
        order: Math.max(0, ...orders) + 1,
        whatToMake: [],
        hints: [],
      },
    });
  };

  const edit = (id: string) => {
    load.reset();
    const drafted = edits[id];
    if (drafted && !isDeleted(drafted)) setEditing({ id, value: drafted, isNew: false });
    else {
      const task = live.find((t) => t.id === id);
      if (task) load.mutate(task);
    }
  };

  const remove = (id: string) => {
    const next = { ...edits };
    if (isTempId(id)) delete next[id];
    else next[id] = { deleted: true };
    onChange(next);
    setEditing(null);
  };

  return (
    <div className="flex flex-col items-start gap-3">
      {shown.length === 0 && <p className="text-sm text-ink-muted">No tasks yet.</p>}
      <ul className="flex w-full flex-col gap-2">
        {shown.map((task) => (
          <li key={task.id} className="flex items-center justify-between gap-4">
            <span className="text-ink">{task.title}</span>
            <Button
              isPrimary={false}
              aria-label={`Edit task ${task.title}`}
              disabled={load.isPending}
              onClick={() => edit(task.id)}
            >
              Edit
            </Button>
          </li>
        ))}
      </ul>
      {load.isError && <p className="text-sm text-danger-700">{load.error.message}</p>}
      <Button isPrimary={false} onClick={add}>
        Add task
      </Button>

      {editing && (
        <TaskDialog
          task={editing.value}
          isNew={editing.isNew}
          onClose={() => setEditing(null)}
          onSave={(value) => {
            onChange({ ...edits, [editing.id]: value });
            setEditing(null);
          }}
          onDelete={() => remove(editing.id)}
        />
      )}
    </div>
  );
}
