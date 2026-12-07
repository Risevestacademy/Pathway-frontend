import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import clsx from "clsx";
import { Badge } from "../../../components/ui/Badge";
import { Button, LinkButton } from "../../../components/ui/Button";
import { Skeleton } from "../../../components/ui/Skeleton";
import { StateMessage } from "../../../components/ui/StateMessage";
import { fetchAdminCareer } from "../../../lib/api/adminCareers.api";
import { queryKeys } from "../../../lib/queryKeys";
import { STATUS_LABEL, formatDate, type AdminCareerRow } from "../admin.utils";
import { LOCAL_ID_PREFIX } from "../adminStore";
import { useAdminCareers } from "../hooks/useAdminCareers";
import {
  toBasicsForm,
  toCareerSnapshot,
  validateBasics,
  type CareerBasicsForm,
  type CareerSnapshot,
} from "../careerBasics";
import {
  sameSource,
  toSourceChange,
  withDraftedSources,
  type CareerSource,
} from "../careerSources";
import {
  draftedResources,
  toResourceChanges,
  type CareerResource,
  type ResourceEdits,
} from "../careerResources";
import {
  applyRoadmapChanges,
  isTempId,
  nextTempId,
  restoreDeleted,
  toRoadmapChanges,
  type Roadmap,
} from "../careerRoadmap";
import { useLiveRoadmap } from "../hooks/useLiveRoadmap";
import { draftedTasks, toTaskChanges, type TaskEdits } from "../careerTasks";
import {
  draftedOutlook,
  toOutlookChanges,
  type OutlookEdits,
  type OutlookRow,
} from "../careerOutlook";
import { isDeleted } from "../keyedEdits";
import type { DiffNotice } from "../adminSessions.types";
import { useSkillsCatalogue } from "../../skillCheck/hooks/useSkillCheck";
import { useCareerDraft, useCareerDraftActions } from "../hooks/useCareerDraft";
import { Banner } from "./Banner";
import { DetailsTab } from "./DetailsTab";
import { DiscardDraftButton, StaleDraftBanner } from "./DraftControls";
import { HistoryTab } from "./HistoryTab";
import { OutlookTab } from "./OutlookTab";
import { ResourcesTab } from "./ResourcesTab";
import { RoadmapTab } from "./RoadmapTab";
import { SourcesTab } from "./SourcesTab";
import { SkillsTab } from "./SkillsTab";
import { SubmitBlockers } from "./SubmitBlockers";

const TABS = ["Details", "Skills", "Roadmap", "Outlook", "Resources", "Sources", "History"] as const;
type Tab = (typeof TABS)[number];

const STATUS_TONE = { published: "success", draft: "neutral", retired: "danger" } as const;

/** Loads the career, then hands a ready starting point to the editor. */
export function CareerEditorPage({
  careerId,
  initialTab,
}: {
  careerId: string;
  initialTab?: string;
}) {
  const { rows, isPending: rowsPending } = useAdminCareers({ detailFor: [careerId] });
  const isLocal = careerId.startsWith(LOCAL_ID_PREFIX);

  // The admin endpoint returns a career in any status, with its pathway steps.
  const career = useQuery({
    queryKey: queryKeys.admin.careers.detail(careerId),
    queryFn: () => fetchAdminCareer(careerId),
    enabled: !isLocal,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const draft = useCareerDraft(isLocal ? undefined : careerId);
  const live = useLiveRoadmap(career.data?.roadmap);
  const row = rows.find((r) => r.id === careerId);

  // Fixed once loaded: saving changes the queries, which must not reset the form.
  const [start, setStart] = useState<{
    careerId: string;
    snapshot: CareerSnapshot;
    sources: CareerSource[];
    resources: ResourceEdits;
    roadmap: Roadmap | undefined;
    tasks: TaskEdits;
    outlook: OutlookEdits;
  }>();
  const started = start?.careerId === careerId ? start : undefined;
  if (!started && career.data && draft.ready && !draft.isError && !live.isPending) {
    setStart({
      careerId,
      snapshot: draft.snapshot ?? career.data.snapshot,
      sources: withDraftedSources(career.data.sources, draft.changes),
      resources: draftedResources(draft.changes),
      tasks: draftedTasks(draft.changes),
      outlook: draftedOutlook(draft.changes),
      roadmap: live.roadmap && applyRoadmapChanges(live.roadmap, draft.changes),
    });
  }

  const draftFailed = !started && draft.isError;
  const loading =
    rowsPending || (!isLocal && (career.isPending || (!started && !draftFailed && !career.isError)));

  if (loading) {
    return (
      <main id="main-content" aria-busy className="flex flex-1 flex-col gap-6 px-page-mobile py-6 sm:px-page-tablet lg:p-8">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-16 w-1/2" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (!row || (!isLocal && !started)) {
    return (
      <main id="main-content" className="flex flex-1 flex-col gap-6 px-page-mobile py-6 sm:px-page-tablet lg:p-8">
        <BackButton />
        <StateMessage
          kind={row ? "error" : "no-match"}
          title={row ? "Couldn’t load this career" : "Career not found"}
          body="Go back to the careers list and try again."
        />
      </main>
    );
  }

  return (
    <CareerEditor
      key={careerId}
      row={row}
      snapshot={started?.snapshot}
      initialSources={started?.sources ?? []}
      liveSources={career.data?.sources ?? []}
      initialResourceEdits={started?.resources ?? {}}
      liveResources={career.data?.resources ?? []}
      pathwayId={career.data?.pathway?.id}
      initialRoadmap={started?.roadmap}
      initialTasks={started?.tasks ?? {}}
      initialOutlook={started?.outlook ?? {}}
      liveOutlook={career.data?.outlook ?? []}
      liveRoadmap={live.roadmap}
      draftSessionId={draft.sessionId}
      createdCareer={draft.createdCareer}
      stale={draft.stale}
      reloadLive={async () => {
        const { data } = await career.refetch();
        if (!data) return undefined;
        setStart({
          careerId,
          snapshot: data.snapshot,
          sources: data.sources,
          resources: {},
          tasks: {},
          outlook: {},
          roadmap: live.roadmap,
        });
        return data;
      }}
      initialTab={TABS.find((t) => t === initialTab) ?? "Details"}
    />
  );
}

function BackButton() {
  return (
    <LinkButton isPrimary={false} to="/admin/careers" className="self-start">
      <ChevronLeft className="size-4" aria-hidden />
      Back
    </LinkButton>
  );
}

function CareerEditor({
  row,
  initialTab,
  snapshot,
  initialSources,
  liveSources,
  initialResourceEdits,
  liveResources,
  pathwayId,
  initialRoadmap,
  initialTasks,
  initialOutlook,
  liveOutlook,
  liveRoadmap,
  draftSessionId,
  createdCareer,
  stale,
  reloadLive,
}: {
  row: AdminCareerRow;
  /** Missing for careers that only exist in this browser. */
  snapshot: CareerSnapshot | undefined;
  initialSources: CareerSource[];
  liveSources: CareerSource[];
  initialResourceEdits: ResourceEdits;
  liveResources: CareerResource[];
  pathwayId: string | undefined;
  /** Missing when the live stages can't be read. */
  initialRoadmap: Roadmap | undefined;
  liveRoadmap: Roadmap | undefined;
  initialTasks: TaskEdits;
  initialOutlook: OutlookEdits;
  liveOutlook: OutlookRow[];
  draftSessionId: string | undefined;
  createdCareer: boolean;
  stale: boolean;
  /** Starts the form over from the live career, e.g. once its draft is gone. */
  reloadLive: () => Promise<{ snapshot: CareerSnapshot; sources: CareerSource[] } | undefined>;
  initialTab: Tab;
}) {
  const actions = useCareerDraftActions(row.id, draftSessionId);
  const [basics, setBasics] = useState(() => snapshot && toBasicsForm(snapshot.career));
  const [skills, setSkills] = useState(snapshot?.skills ?? []);
  // What the server has: the details and skills share one CAREER snapshot.
  const [savedCareer, setSavedCareer] = useState(() => JSON.stringify({ basics, skills }));
  const [sources, setSources] = useState(initialSources);
  const [savedSources, setSavedSources] = useState(() => JSON.stringify(initialSources));
  const [resourceEdits, setResourceEdits] = useState(initialResourceEdits);
  const [savedResources, setSavedResources] = useState(() => JSON.stringify(initialResourceEdits));
  const [roadmap, setRoadmap] = useState(initialRoadmap);
  const [savedRoadmap, setSavedRoadmap] = useState(initialRoadmap);
  const [taskEdits, setTaskEdits] = useState(initialTasks);
  const [savedTasks, setSavedTasks] = useState(() => JSON.stringify(initialTasks));
  const [outlookEdits, setOutlookEdits] = useState(initialOutlook);
  const [savedOutlook, setSavedOutlook] = useState(() => JSON.stringify(initialOutlook));
  const catalogue = useSkillsCatalogue();
  const [saveError, setSaveError] = useState<string>();
  const [problems, setProblems] = useState<string[]>([]);
  const [blockers, setBlockers] = useState<DiffNotice[]>([]);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const careerDirty = JSON.stringify({ basics, skills }) !== savedCareer;
  const sourcesDirty = JSON.stringify(sources) !== savedSources;
  const resourcesDirty = JSON.stringify(resourceEdits) !== savedResources;
  const roadmapDirty = JSON.stringify(roadmap) !== JSON.stringify(savedRoadmap);
  const tasksDirty = JSON.stringify(taskEdits) !== savedTasks;
  const outlookDirty = JSON.stringify(outlookEdits) !== savedOutlook;
  const dirty =
    careerDirty ||
    sourcesDirty ||
    resourcesDirty ||
    roadmapDirty ||
    tasksDirty ||
    outlookDirty;
  const errors = basics ? validateBasics(basics) : {};
  const shownErrors = attempted ? errors : {};
  const skillName = (id: string) =>
    catalogue.data?.find((s) => s.id === id)?.name ?? "Unknown skill";
  const resourceOptions = [
    ...liveResources.map((r) => ({ id: r.id, name: resourceEdits[r.id]?.title ?? r.title })),
    ...Object.entries(resourceEdits)
      .filter(([id]) => isTempId(id))
      .map(([id, r]) => ({ id, name: r.title })),
  ];
  const tempIds = [
    ...Object.keys(resourceEdits),
    ...Object.keys(taskEdits),
    ...Object.keys(outlookEdits),
    ...(roadmap?.pathway ? [roadmap.pathway.id] : []),
    ...(roadmap?.stages.map((s) => s.id) ?? []),
    ...(roadmap?.steps.map((s) => s.id) ?? []),
  ];

  const touched = () => {
    setSubmitted(false);
    setSaveError(undefined);
  };
  const editBasics = (patch: Partial<CareerBasicsForm>) => {
    setBasics((current) => current && { ...current, ...patch });
    touched();
  };
  const editSkills = (next: CareerSnapshot["skills"]) => {
    setSkills(next);
    touched();
  };
  const editRoadmap = (next: Roadmap) => {
    // A removed new step takes its new tasks with it.
    const gone = (roadmap?.steps ?? [])
      .filter((s) => isTempId(s.id) && !next.steps.some((x) => x.id === s.id))
      .map((s) => s.id);
    if (gone.length > 0) {
      setTaskEdits((current) =>
        Object.fromEntries(
          Object.entries(current).filter(
            ([, edit]) => isDeleted(edit) || !gone.includes(edit.stepId ?? ""),
          ),
        ),
      );
    }
    setRoadmap(next);
    touched();
  };
  const editResources = (next: ResourceEdits) => {
    // A deleted new resource can't stay attached to a step.
    const gone = Object.keys(resourceEdits).filter((id) => isTempId(id) && !next[id]);
    if (gone.length > 0) {
      setRoadmap(
        (current) =>
          current && {
            ...current,
            steps: current.steps.map((s) => ({
              ...s,
              resourceIds: s.resourceIds.filter((id) => !gone.includes(id)),
            })),
          },
      );
    }
    setResourceEdits(next);
    touched();
  };
  const editTasks = (next: TaskEdits) => {
    setTaskEdits(next);
    touched();
  };
  const editOutlook = (next: OutlookEdits) => {
    setOutlookEdits(next);
    touched();
  };
  const editSources = (next: CareerSource[]) => {
    setSources(next);
    touched();
  };

  /** Saves what changed, and submits it if asked. Failures keep the edits on the page. */
  const save = async ({ submit = false } = {}) => {
    setAttempted(true);
    setSaveError(undefined);
    setSubmitted(false);
    setBlockers([]);
    try {
      if (!basics) return;
      if (Object.keys(errors).length > 0) {
        setTab("Details"); // Where the problems are shown.
        return;
      }

      let sessionId = actions.sessionId;
      if (dirty) {
        const roadmapChanges = (next: Roadmap | undefined) =>
          liveRoadmap && next ? toRoadmapChanges(row.id, liveRoadmap, next) : [];
        const nextRoadmap = roadmapChanges(roadmap);
        const changed = (source: CareerSource) =>
          !liveSources.some((live) => live.id === source.id && sameSource(live, source));
        const careerChanges = careerDirty
          ? [
              {
                contentType: "CAREER" as const,
                contentId: row.id,
                snapshot: toCareerSnapshot(basics, skills) as unknown as Record<string, unknown>,
              },
            ]
          : [];
        const result = await actions.save(
          [
            ...careerChanges,
            ...sources.filter(changed).map(toSourceChange),
            ...toResourceChanges(resourceEdits),
            ...nextRoadmap,
            ...toTaskChanges(taskEdits),
            ...toOutlookChanges(outlookEdits),
          ],
          [
            ...sources.filter((source) => !changed(source)).map(toSourceChange),
            // New resources that were saved and then deleted.
            ...toResourceChanges(JSON.parse(savedResources) as ResourceEdits).filter(
              (change) => !resourceEdits[change.contentId],
            ),
            ...toTaskChanges(JSON.parse(savedTasks) as TaskEdits).filter(
              (change) => !taskEdits[change.contentId],
            ),
            ...toOutlookChanges(JSON.parse(savedOutlook) as OutlookEdits).filter(
              (change) => !outlookEdits[change.contentId],
            ),
            // Roadmap changes that were saved and have since been undone.
            ...roadmapChanges(savedRoadmap).filter(
              (old) =>
                !nextRoadmap.some(
                  (c) => c.contentType === old.contentType && c.contentId === old.contentId,
                ),
            ),
          ],
        );
        sessionId = result.sessionId;
        setProblems(result.problems);
        setSavedCareer(JSON.stringify({ basics, skills }));
        setSavedSources(JSON.stringify(sources));
        setSavedResources(JSON.stringify(resourceEdits));
        setSavedRoadmap(roadmap);
        setSavedTasks(JSON.stringify(taskEdits));
        setSavedOutlook(JSON.stringify(outlookEdits));
        setLastSavedAt(new Date().toISOString());
      }
      if (submit && row.status === "draft" && roadmap && roadmap.steps.length === 0) {
        setProblems(["Add at least one roadmap step: a career can’t be published without one."]);
        return;
      }
      if (submit && sessionId) {
        const blocking = await actions.submit(sessionId);
        setBlockers(blocking);
        if (blocking.length > 0) return;
        setProblems([]);
        setSubmitted(true);
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Please try again.");
    }
  };

  const discarded = async () => {
    actions.forget();
    const reloaded = await reloadLive();
    const live = reloaded?.snapshot ?? snapshot;
    const nextSources = reloaded?.sources ?? liveSources;
    setSources(nextSources);
    setSavedSources(JSON.stringify(nextSources));
    setResourceEdits({});
    setSavedResources("{}");
    setRoadmap(liveRoadmap);
    setSavedRoadmap(liveRoadmap);
    setTaskEdits({});
    setSavedTasks("{}");
    setOutlookEdits({});
    setSavedOutlook("{}");
    const next = { basics: live && toBasicsForm(live.career), skills: live?.skills ?? [] };
    setBasics(next.basics);
    setSkills(next.skills);
    setSavedCareer(JSON.stringify(next));
    setAttempted(false);
    setProblems([]);
    setBlockers([]);
    touched();
  };

  const copyChanges = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ details: basics, skills, sources, resourceEdits, roadmap, taskEdits, outlookEdits }, null, 2));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const title = basics?.title.trim() || row.title;
  const updated = formatDate(lastSavedAt ?? row.updatedAt);

  return (
    <main id="main-content" className="flex flex-1 flex-col gap-6 px-page-mobile py-6 sm:px-page-tablet lg:p-8">
      <BackButton />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span
            aria-hidden
            className="grid size-[72px] shrink-0 place-items-center rounded-2xl bg-info-50 font-display text-2xl font-semibold text-brand-700"
          >
            {title.charAt(0)}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                {title}
              </h1>
              {dirty ? (
                <Badge tone="warning">Unsaved changes</Badge>
              ) : (
                <Badge tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</Badge>
              )}
            </div>
            <p className="mt-1 text-ink-muted">
              {dirty ? `${STATUS_LABEL[row.status]} · ` : ""}Last updated {updated}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {actions.sessionId && (
            <DiscardDraftButton
              sessionId={actions.sessionId}
              createdCareer={createdCareer}
              disabled={actions.isPending}
              onDiscarded={() => void discarded()}
            />
          )}
          {dirty ? (
            <Button isPrimary={false} disabled={actions.isPending} onClick={() => void save()}>
              Save draft
            </Button>
          ) : (
            // Local dummy careers have no public page to preview.
            !row.isLocal && (
              <LinkButton
                isPrimary={false}
                to="/careers/$careerId"
                params={{ careerId: row.id }}
              >
                Preview as learner
              </LinkButton>
            )
          )}
          <Button
            disabled={actions.isPending || !basics || (!dirty && !actions.sessionId)}
            onClick={() => void save({ submit: true })}
          >
            Submit changes for review
          </Button>
        </div>
      </div>

      <div role="tablist" aria-label="Career sections" className="flex flex-wrap gap-x-6 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            onClick={() => setTab(t)}
            className={clsx(
              "-mb-px border-b-2 px-0.5 py-3 text-base focus-ring",
              tab === t
                ? "border-brand-600 font-medium text-brand-700"
                : "border-transparent text-ink-muted hover:text-ink",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {stale && actions.sessionId && <StaleDraftBanner sessionId={actions.sessionId} />}

      {saveError && (
        <Banner
          tone="danger"
          title="We could not save your changes"
          actions={
            <>
              <Button isPrimary={false} onClick={copyChanges}>
                {copied ? "Copied" : "Copy my changes"}
              </Button>
            </>
          }
        >
          {saveError} Your edits are still on this page.
        </Banner>
      )}

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="flex flex-col gap-6">
        {submitted && (
          <Banner tone="info" title="Submitted for review">
            It’s in the Reviews inbox. Learners see the changes once they are approved and
            published.
          </Banner>
        )}
        {problems.length > 0 && (
          <Banner tone="danger" title="Saved, but not ready to submit">
            {problems.join(" ")}
          </Banner>
        )}

        <SubmitBlockers
          blockers={blockers}
          canKeep={(id) =>
            Boolean(taskEdits[id] && isDeleted(taskEdits[id])) ||
            Boolean(
              roadmap && liveRoadmap && restoreDeleted(liveRoadmap, roadmap, id) !== roadmap,
            )
          }
          onKeep={(id) => {
            if (taskEdits[id]) {
              const next = { ...taskEdits };
              delete next[id];
              editTasks(next);
            } else if (roadmap && liveRoadmap) {
              editRoadmap(restoreDeleted(liveRoadmap, roadmap, id));
            }
            setBlockers((current) => current.filter((b) => b.entityId !== id));
          }}
        />

        {tab === "Details" &&
          (basics ? (
            <DetailsTab basics={basics} errors={shownErrors} onChange={editBasics} />
          ) : (
            <p className="text-ink-muted">
              This career only exists in this browser, so its details can’t be edited.
            </p>
          ))}

        {tab === "Skills" &&
          (basics ? (
            <SkillsTab
              skills={skills}
              catalogue={catalogue.data}
              isError={catalogue.isError}
              onRetry={() => void catalogue.refetch()}
              onChange={editSkills}
            />
          ) : (
            <p className="text-ink-muted">
              This career only exists in this browser, so its skills can’t be edited.
            </p>
          ))}

        {tab === "Roadmap" &&
          (roadmap && liveRoadmap ? (
            <RoadmapTab
              careerName={title}
              roadmap={roadmap}
              live={liveRoadmap}
              skills={skills.map(({ skillId }) => ({ id: skillId, name: skillName(skillId) }))}
              resources={resourceOptions}
              usedIds={tempIds}
              tasks={taskEdits}
              onChange={editRoadmap}
              onTasksChange={editTasks}
            />
          ) : (
            <p className="text-ink-muted">
              {row.isLocal
                ? "This career only exists in this browser, so its roadmap can’t be edited."
                : "We couldn’t load this roadmap’s stages, so it can’t be edited right now."}
            </p>
          ))}

        {tab === "Outlook" &&
          (basics ? (
            <OutlookTab
              careerId={row.id}
              rows={liveOutlook}
              edits={outlookEdits}
              sources={sources}
              nextId={nextTempId(tempIds)}
              onChange={editOutlook}
            />
          ) : (
            <p className="text-ink-muted">
              This career only exists in this browser, so its outlook can’t be edited.
            </p>
          ))}

        {tab === "Resources" && (
          <ResourcesTab
            careerId={row.id}
            careerName={title}
            pathwayId={pathwayId}
            resources={liveResources}
            edits={resourceEdits}
            steps={roadmap?.steps}
            nextId={nextTempId(tempIds)}
            onChange={editResources}
          />
        )}

        {tab === "Sources" && <SourcesTab sources={sources} onChange={editSources} />}

        {tab === "History" && <HistoryTab />}
      </div>
    </main>
  );
}
