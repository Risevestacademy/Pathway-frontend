import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import {
  isTempId,
  moveSaved,
  nextOrder,
  nextTempId,
  type Roadmap,
  type RoadmapStep,
  type Stage,
} from "../careerRoadmap";
import type { TaskEdits } from "../careerTasks";
import { isDeleted } from "../keyedEdits";
import { NamedDialog, StepDialog } from "./RoadmapDialogs";
import { StepTasks } from "./StepTasks";

type Option = { id: string; name: string };

interface RoadmapTabProps {
  careerName: string;
  roadmap: Roadmap;
  live: Roadmap;
  skills: Option[];
  resources: Option[];
  /** Every temp id already used in this session. */
  usedIds: string[];
  tasks: TaskEdits;
  onChange: (roadmap: Roadmap) => void;
  onTasksChange: (tasks: TaskEdits) => void;
}

type Editing =
  | { kind: "pathway" }
  | { kind: "stage"; stage: Stage; isNew: boolean }
  | { kind: "step"; step: RoadmapStep; isNew: boolean }
  | null;

const upsert = <T extends { id: string }>(items: T[], item: T) =>
  items.some((i) => i.id === item.id)
    ? items.map((i) => (i.id === item.id ? item : i))
    : [...items, item];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function MoveButtons<T extends { id: string }>({
  name,
  items,
  index,
  onMove,
}: {
  name: string;
  /** The neighbours it can swap with. */
  items: T[];
  index: number;
  onMove: (id: string, otherId: string) => void;
}) {
  const item = items[index];
  const button = (label: string, other: T | undefined, Icon: typeof ArrowUp) => (
    <Button
      isPrimary={false}
      aria-label={`Move ${name} ${label}`}
      disabled={!other || isTempId(item.id) || isTempId(other.id)}
      onClick={() => other && onMove(item.id, other.id)}
    >
      <Icon className="size-4" aria-hidden />
    </Button>
  );
  return (
    <div className="flex gap-2">
      {button("up", items[index - 1], ArrowUp)}
      {button("down", items[index + 1], ArrowDown)}
    </div>
  );
}

export function RoadmapTab({
  careerName,
  roadmap,
  live,
  skills,
  resources,
  usedIds,
  tasks,
  onChange,
  onTasksChange,
}: RoadmapTabProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const [reordering, setReordering] = useState(false);
  const [openStepId, setOpenStepId] = useState<string>();
  const { pathway, stages, steps } = roadmap;

  /** The pathway is created along with its first stage or step. */
  const withPathway = (next: Roadmap, taken: string): Roadmap => ({
    ...next,
    pathway: next.pathway ?? {
      id: nextTempId([...usedIds, taken]),
      title: `${careerName} pathway`,
      description: null,
    },
  });

  const addStage = () =>
    setEditing({
      kind: "stage",
      isNew: true,
      stage: {
        id: nextTempId(usedIds),
        title: "",
        description: null,
        order: nextOrder([...live.stages, ...stages]),
      },
    });

  const addStep = () =>
    setEditing({
      kind: "step",
      isNew: true,
      step: {
        id: nextTempId(usedIds),
        stageId: stages[0]?.id ?? null,
        order: nextOrder([...live.steps, ...steps]),
        title: "",
        description: null,
        learningObjective: "",
        prerequisites: null,
        expectedActivity: "",
        skillIds: [],
        resourceIds: [],
      },
    });

  const groups: { stage: Stage | null; steps: RoadmapStep[] }[] = [
    ...stages.map((stage) => ({ stage, steps: steps.filter((s) => s.stageId === stage.id) })),
    { stage: null, steps: steps.filter((s) => !stages.some((x) => x.id === s.stageId)) },
  ].filter((group) => group.stage || group.steps.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">Roadmap</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {plural(steps.length, "step")} in {plural(stages.length, "stage")}. Learners see them
            in this order.
            {reordering && " New stages and steps can be moved once they are published."}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {pathway && (
            <Button isPrimary={false} onClick={() => setEditing({ kind: "pathway" })}>
              Pathway details
            </Button>
          )}
          <Button
            isPrimary={false}
            aria-pressed={reordering}
            disabled={steps.length < 2 && stages.length < 2}
            onClick={() => setReordering((r) => !r)}
          >
            {reordering ? "Done" : "Reorder"}
          </Button>
          <Button isPrimary={false} onClick={addStage}>
            Add stage
          </Button>
          <Button onClick={addStep}>Add step</Button>
        </div>
      </div>

      {groups.length === 0 && (
        <section className="rounded-3xl border border-line-strong">
          <StateMessage
            kind="empty"
            title="No roadmap yet"
            body="Add a stage and its steps. A career needs at least one step to be published."
          />
        </section>
      )}

      {groups.map(({ stage, steps: inStage }) => {
        const index = stage ? stages.indexOf(stage) : -1;
        const heading = stage ? `Stage ${index + 1} · ${stage.title}` : "Steps without a stage";
        return (
          <section
            key={stage?.id ?? "none"}
            aria-label={heading}
            className="overflow-hidden rounded-3xl border border-line-strong"
          >
            <div className="flex items-center justify-between gap-4 bg-brand-50 px-6 py-4">
              <div>
                <h3 className="font-medium text-ink">{heading}</h3>
                <p className="mt-0.5 text-sm text-ink-muted">{plural(inStage.length, "step")}</p>
              </div>
              {stage &&
                (reordering ? (
                  <MoveButtons
                    name={stage.title}
                    items={stages}
                    index={index}
                    onMove={(a, b) => onChange({ ...roadmap, stages: moveSaved(stages, a, b) })}
                  />
                ) : (
                  <Button
                    isPrimary={false}
                    onClick={() => setEditing({ kind: "stage", stage, isNew: false })}
                  >
                    Edit stage
                  </Button>
                ))}
            </div>
            <ul className="divide-y divide-line border-t border-line">
              {inStage.map((step, i) => (
                <li key={step.id} className="flex flex-wrap items-center gap-4 px-6 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-ink">{step.title}</p>
                    <p className="text-sm text-ink-muted">
                      {plural(step.skillIds.length, "skill")} ·{" "}
                      {plural(step.resourceIds.length, "resource")}
                    </p>
                  </div>
                  {reordering ? (
                    <MoveButtons
                      name={step.title}
                      items={inStage}
                      index={i}
                      onMove={(a, b) => onChange({ ...roadmap, steps: moveSaved(steps, a, b) })}
                    />
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        isPrimary={false}
                        aria-label={`Tasks for ${step.title}`}
                        aria-expanded={openStepId === step.id}
                        onClick={() =>
                          setOpenStepId((id) => (id === step.id ? undefined : step.id))
                        }
                      >
                        Tasks
                      </Button>
                      <Button
                        isPrimary={false}
                        aria-label={`Edit ${step.title}`}
                        onClick={() => setEditing({ kind: "step", step, isNew: false })}
                      >
                        Edit
                      </Button>
                    </div>
                  )}
                  {openStepId === step.id && !reordering && (
                    <div className="basis-full rounded-2xl bg-surface-muted p-4">
                      <StepTasks
                        pathwayId={live.pathway?.id}
                        stepId={step.id}
                        edits={tasks}
                        nextId={nextTempId(usedIds)}
                        onChange={onTasksChange}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {editing?.kind === "pathway" && pathway && (
        <NamedDialog
          heading="Pathway details"
          value={pathway}
          submitLabel="Save pathway"
          onClose={() => setEditing(null)}
          onSave={(value) => {
            onChange({ ...roadmap, pathway: { ...pathway, ...value } });
            setEditing(null);
          }}
        />
      )}

      {editing?.kind === "stage" && (
        <NamedDialog
          heading={editing.isNew ? "Add a stage" : "Edit stage"}
          value={editing.stage}
          submitLabel={editing.isNew ? "Add stage" : "Save stage"}
          onClose={() => setEditing(null)}
          onSave={(value) => {
            const stage = { ...editing.stage, ...value };
            onChange(withPathway({ ...roadmap, stages: upsert(stages, stage) }, stage.id));
            setEditing(null);
          }}
          onDelete={
            editing.isNew
              ? undefined
              : () => {
                  onChange({ ...roadmap, stages: stages.filter((s) => s.id !== editing.stage.id) });
                  setEditing(null);
                }
          }
          deleteBlocked={
            steps.some((s) => s.stageId === editing.stage.id)
              ? "This stage has steps. Move or delete them first."
              : undefined
          }
        />
      )}

      {editing?.kind === "step" && (
        <StepDialog
          step={editing.step}
          isNew={editing.isNew}
          stages={stages}
          skills={skills}
          resources={resources}
          hasNewTasks={Object.values(tasks).some(
            (task) => !isDeleted(task) && task.stepId === editing.step.id,
          )}
          onClose={() => setEditing(null)}
          onSave={(step) => {
            onChange(withPathway({ ...roadmap, steps: upsert(steps, step) }, step.id));
            setEditing(null);
          }}
          onDelete={() => {
            onChange({ ...roadmap, steps: steps.filter((s) => s.id !== editing.step.id) });
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
