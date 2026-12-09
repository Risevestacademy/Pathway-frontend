import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import clsx from "clsx";
import { Badge } from "../../../components/ui/Badge";
import { Button, LinkButton } from "../../../components/ui/Button";
import { Skeleton } from "../../../components/ui/Skeleton";
import { StateMessage } from "../../../components/ui/StateMessage";
import { fetchAdminCareer } from "../../../lib/api/adminCareers.api";
import { EditSessionError } from "../../../lib/api/adminSessions.api";
import { fetchPathwayOrNull } from "../../../lib/api/pathways.api";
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
  describeRefusal,
  describeWarnings,
  emptyResource,
  sameSnapshot,
  toContentChanges,
  withPublicDetails,
  type CareerResource,
  type CareerSource,
  type NameOf,
  type ResourceSnapshot,
  type SourceSnapshot,
} from "../careerContent";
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
import type { DiffNotice, SessionChange } from "../adminSessions.types";
import { useSkillsCatalogue } from "../../skillCheck/hooks/useSkillCheck";
import { useCareerDraft, useCareerDraftActions } from "../hooks/useCareerDraft";
import { Banner } from "./Banner";
import { ChangesRequestedNotice } from "./ChangesRequestedNotice";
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

/** Resource and source changes, by id. */
interface ContentEdits {
  resources: Record<string, ResourceSnapshot>;
  sources: Record<string, SourceSnapshot>;
}

const NO_EDITS: ContentEdits = { resources: {}, sources: {} };

/**
 * The edits with `next` in place of `id`'s. Undefined, or the live values again,
 * means there is no change to keep.
 */
function withEdit<T extends object>(
  edits: Record<string, T>,
  id: string,
  next: T | undefined,
  live: T | undefined,
): Record<string, T> {
  if (next && !(live && sameSnapshot(next, live))) return { ...edits, [id]: next };
  return Object.fromEntries(Object.entries(edits).filter(([key]) => key !== id));
}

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

  // The admin read leaves out a resource's description, certification cost and
  // why it was chosen. The public pathway has them, for a published career.
  const published = career.data?.detail.status === "PUBLISHED";
  const publicPathway = useQuery({
    queryKey: queryKeys.pathway(careerId),
    queryFn: () => fetchPathwayOrNull(careerId),
    enabled: !isLocal && published,
    refetchOnWindowFocus: false,
  });

  const draft = useCareerDraft(isLocal ? undefined : careerId);
  const live = useLiveRoadmap(career.data?.roadmap);
  const row = rows.find((r) => r.id === careerId);

  // Fixed once loaded: saving changes the queries, which must not reset the form.
  const [start, setStart] = useState<{
    careerId: string;
    snapshot: CareerSnapshot;
    content: ContentEdits;
    roadmap: Roadmap | undefined;
    tasks: TaskEdits;
    outlook: OutlookEdits;
  }>();
  const started = start?.careerId === careerId ? start : undefined;
  if (!started && career.data && draft.ready && !draft.isError && !live.isPending) {
    setStart({
      careerId,
      snapshot: draft.snapshot ?? career.data.snapshot,
      content: { resources: draft.resources, sources: draft.sources },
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
      initialContent={started?.content ?? NO_EDITS}
      resources={withPublicDetails(career.data?.resources ?? [], publicPathway.data)}
      resourcesLoading={published && publicPathway.isPending}
      sources={career.data?.sources ?? []}
      initialRoadmap={started?.roadmap}
      initialTasks={started?.tasks ?? {}}
      initialOutlook={started?.outlook ?? {}}
      liveOutlook={career.data?.outlook ?? []}
      liveRoadmap={live.roadmap}
      liveStepCount={career.data?.roadmap.steps.length ?? 0}
      draftSessionId={draft.sessionId}
      savedIds={draft.changes.map((c) => c.contentId)}
      createdCareer={draft.createdCareer}
      stale={draft.stale}
      notice={
        isLocal ? null : (
          <ChangesRequestedNotice careerId={careerId} onStarted={() => setStart(undefined)} />
        )
      }
      reloadLive={async () => {
        const { data } = await career.refetch();
        if (!data) return undefined;
        setStart({
          careerId,
          snapshot: data.snapshot,
          content: NO_EDITS,
          tasks: {},
          outlook: {},
          roadmap: live.roadmap,
        });
        return data.snapshot;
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
  initialContent,
  resources,
  resourcesLoading,
  sources,
  initialRoadmap,
  initialTasks,
  initialOutlook,
  liveOutlook,
  liveRoadmap,
  liveStepCount,
  draftSessionId,
  savedIds,
  createdCareer,
  stale,
  notice,
  reloadLive,
}: {
  row: AdminCareerRow;
  /** Missing for careers that only exist in this browser. */
  snapshot: CareerSnapshot | undefined;
  /** The resource and source changes saved in the draft. */
  initialContent: ContentEdits;
  /** The live resources and sources. */
  resources: CareerResource[];
  resourcesLoading: boolean;
  sources: CareerSource[];
  /** Missing when the live stages can't be read. */
  initialRoadmap: Roadmap | undefined;
  liveRoadmap: Roadmap | undefined;
  /** From the admin read, which has the steps even when the stages can't be read. */
  liveStepCount: number;
  initialTasks: TaskEdits;
  initialOutlook: OutlookEdits;
  liveOutlook: OutlookRow[];
  draftSessionId: string | undefined;
  /** The id of everything saved in the draft, including what has since been removed here. */
  savedIds: string[];
  createdCareer: boolean;
  stale: boolean;
  /** Shown above the tabs, e.g. that changes were sent back. */
  notice: ReactNode;
  /** Starts the form over from the live career, e.g. once its draft is gone. */
  reloadLive: () => Promise<CareerSnapshot | undefined>;
  initialTab: Tab;
}) {
  const actions = useCareerDraftActions(row.id, draftSessionId);
  const [basics, setBasics] = useState(() => snapshot && toBasicsForm(snapshot.career));
  const [skills, setSkills] = useState(snapshot?.skills ?? []);
  // What the server has: the details and skills share one CAREER snapshot.
  const [savedCareer, setSavedCareer] = useState(() => JSON.stringify({ basics, skills }));
  // Resources and sources: one RESOURCE or SOURCE revision for each changed one.
  const [content, setContent] = useState(initialContent);
  const [savedContent, setSavedContent] = useState(initialContent);
  const [saveProblems, setSaveProblems] = useState<string[]>([]);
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
  const contentDirty = JSON.stringify(content) !== JSON.stringify(savedContent);
  const roadmapDirty = JSON.stringify(roadmap) !== JSON.stringify(savedRoadmap);
  const tasksDirty = JSON.stringify(taskEdits) !== savedTasks;
  const outlookDirty = JSON.stringify(outlookEdits) !== savedOutlook;
  const dirty =
    careerDirty ||
    contentDirty ||
    roadmapDirty ||
    tasksDirty ||
    outlookDirty;
  const errors = basics ? validateBasics(basics) : {};
  const shownErrors = attempted ? errors : {};
  const skillName = (id: string) =>
    catalogue.data?.find((s) => s.id === id)?.name ?? "Unknown skill";
  const addedResources: CareerResource[] = Object.keys(content.resources)
    .filter(isTempId)
    .map((id) => ({
      id,
      stepTitles: roadmap?.steps.filter((s) => s.resourceIds.includes(id)).map((s) => s.title) ?? [],
      live: emptyResource(),
    }));
  const allResources = [...resources, ...addedResources];
  const resourceOptions = allResources
    .map((r) => ({ id: r.id, ...(content.resources[r.id] ?? r.live) }))
    .filter((r) => r.status !== "WITHDRAWN")
    .map((r) => ({ id: r.id, name: r.title }));
  const nameOf: NameOf = (contentType, id) =>
    contentType === "RESOURCE"
      ? (content.resources[id] ?? resources.find((r) => r.id === id)?.live)?.title
      : contentType === "SOURCE"
        ? (content.sources[id] ?? sources.find((s) => s.id === id)?.live)?.name
        : undefined;
  // Temporary ids are shared across a session, so a saved one is never given out again.
  const tempIds = [
    ...savedIds,
    ...Object.keys(content.resources),
    ...Object.keys(taskEdits),
    ...Object.keys(outlookEdits),
    ...(roadmap?.pathway ? [roadmap.pathway.id] : []),
    ...(roadmap?.stages.map((s) => s.id) ?? []),
    ...(roadmap?.steps.map((s) => s.id) ?? []),
  ];

  const touched = () => {
    setSubmitted(false);
    setSaveError(undefined);
    setSaveProblems([]);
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
    // A removed step takes its new tasks with it: they have nowhere to go.
    const gone = (roadmap?.steps ?? [])
      .filter((s) => !next.steps.some((x) => x.id === s.id))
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
  const editResource = (id: string, next: ResourceSnapshot | undefined) => {
    const live = resources.find((r) => r.id === id)?.live;
    setContent((current) => ({ ...current, resources: withEdit(current.resources, id, next, live) }));
    // A deleted new resource can't stay attached to a step.
    if (!next && isTempId(id)) {
      setRoadmap(
        (current) =>
          current && {
            ...current,
            steps: current.steps.map((s) =>
              s.resourceIds.includes(id)
                ? { ...s, resourceIds: s.resourceIds.filter((r) => r !== id) }
                : s,
            ),
          },
      );
    }
    touched();
  };
  const editSource = (id: string, next: SourceSnapshot | undefined) => {
    const live = sources.find((s) => s.id === id)?.live;
    setContent((current) => ({ ...current, sources: withEdit(current.sources, id, next, live) }));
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
  /** Puts everything but the details and skills back to a starting point. */
  const resetContent = () => {
    setContent(NO_EDITS);
    setSavedContent(NO_EDITS);
    setRoadmap(liveRoadmap);
    setSavedRoadmap(liveRoadmap);
    setTaskEdits({});
    setSavedTasks("{}");
    setOutlookEdits({});
    setSavedOutlook("{}");
  };

  /** Saves what changed, and submits it if asked. Failures keep the edits on the page. */
  const save = async ({ submit = false } = {}) => {
    setAttempted(true);
    setSaveError(undefined);
    setSaveProblems([]);
    setSubmitted(false);
    setBlockers([]);
    try {
      if (!basics) return;
      if (careerDirty && Object.keys(errors).length > 0) {
        setTab("Details"); // Where the problems are shown.
        return;
      }

      let sessionId = actions.sessionId;
      if (dirty) {
        const roadmapChanges = (next: Roadmap | undefined) =>
          liveRoadmap && next ? toRoadmapChanges(row.id, liveRoadmap, next) : [];
        const nextRoadmap = roadmapChanges(roadmap);
        const result = await actions.save({
          career: careerDirty ? toCareerSnapshot(basics, skills) : undefined,
          changes: [
            ...toContentChanges(content.resources, content.sources),
            ...nextRoadmap,
            ...toTaskChanges(taskEdits),
            ...toOutlookChanges(outlookEdits),
          ],
          drop: [
            // Resource and source changes that have since been undone or deleted.
            ...Object.keys(savedContent.resources)
              .filter((id) => !(id in content.resources))
              .map((contentId) => ({ contentType: "RESOURCE" as const, contentId })),
            ...Object.keys(savedContent.sources)
              .filter((id) => !(id in content.sources))
              .map((contentId) => ({ contentType: "SOURCE" as const, contentId })),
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
          ] satisfies Pick<SessionChange, "contentType" | "contentId">[],
        });
        sessionId = result.sessionId;
        setProblems(describeWarnings(result.validation, nameOf));
        setSavedCareer(JSON.stringify({ basics, skills }));
        setSavedContent(content);
        setSavedRoadmap(roadmap);
        setSavedTasks(JSON.stringify(taskEdits));
        setSavedOutlook(JSON.stringify(outlookEdits));
        setLastSavedAt(new Date().toISOString());
      }
      // An unreadable roadmap can't be edited, so its live steps are all it has.
      const stepCount = roadmap?.steps.length ?? liveStepCount;
      if (submit && row.status === "draft" && stepCount === 0) {
        setProblems(["Add at least one roadmap step: a career can’t be published without one."]);
        return;
      }
      if (submit && sessionId) {
        const blocking = await actions.submit(sessionId);
        setBlockers(blocking);
        if (blocking.length > 0) return;
        setProblems([]);
        setSubmitted(true);
        // They're in review now. Starting from the live values keeps them out of
        // the next draft, where new items would be created a second time.
        resetContent();
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Please try again.");
      if (error instanceof EditSessionError) {
        setSaveProblems(describeRefusal(error.details, nameOf));
      }
    }
  };

  const discarded = async () => {
    actions.forget();
    const live = (await reloadLive()) ?? snapshot;
    resetContent();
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
      await navigator.clipboard.writeText(JSON.stringify(
          { details: basics, skills, ...content, roadmap, taskEdits, outlookEdits },
          null,
          2,
        ));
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

      {notice}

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
          {saveProblems.map((problem) => (
            <span key={problem} className="mt-1 block">
              {problem}
            </span>
          ))}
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
            {problems.map((problem) => (
              <span key={problem} className="block">
                {problem}
              </span>
            ))}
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
              sources={sources.map((s) => ({
                id: s.id,
                name: (content.sources[s.id] ?? s.live).name,
              }))}
              nextId={nextTempId(tempIds)}
              onChange={editOutlook}
            />
          ) : (
            <p className="text-ink-muted">
              This career only exists in this browser, so its outlook can’t be edited.
            </p>
          ))}

        {tab === "Resources" &&
          (basics ? (
            <ResourcesTab
              careerName={title}
              resources={allResources}
              edits={content.resources}
              loading={resourcesLoading}
              nextId={nextTempId(tempIds)}
              onEdit={editResource}
              onUndo={(id) => editResource(id, undefined)}
            />
          ) : (
            <p className="text-ink-muted">
              This career only exists in this browser, so its resources can’t be edited.
            </p>
          ))}

        {tab === "Sources" &&
          (basics ? (
            <SourcesTab
              sources={sources}
              edits={content.sources}
              onEdit={editSource}
              onUndo={(id) => editSource(id, undefined)}
            />
          ) : (
            <p className="text-ink-muted">
              This career only exists in this browser, so its sources can’t be edited.
            </p>
          ))}

        {tab === "History" && <HistoryTab />}
      </div>
    </main>
  );
}
