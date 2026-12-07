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
import {
  normalizeDraft,
  seedFromDetail,
  seedFromRow,
  type EditableCareer,
  type RoadmapStage,
} from "../admin.editor";
import { STATUS_LABEL, formatDate, type AdminCareerRow } from "../admin.utils";
import { LOCAL_ID_PREFIX, useAdminStore } from "../adminStore";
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
import { useSkillsCatalogue } from "../../skillCheck/hooks/useSkillCheck";
import { useCareerDraft, useCareerDraftActions } from "../hooks/useCareerDraft";
import { Banner } from "./Banner";
import { DetailsTab } from "./DetailsTab";
import { DiscardDraftButton, StaleDraftBanner } from "./DraftControls";
import { HistoryTab } from "./HistoryTab";
import { ResourcesTab } from "./ResourcesTab";
import { RoadmapTab } from "./RoadmapTab";
import { SourcesTab } from "./SourcesTab";
import { SkillsTab } from "./SkillsTab";

const TABS = ["Details", "Skills", "Roadmap", "Resources", "Sources", "History"] as const;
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
  const saved = useAdminStore((s) => s.drafts[careerId]);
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
  const row = rows.find((r) => r.id === careerId);

  // Fixed once loaded: saving changes the queries, which must not reset the form.
  const [start, setStart] = useState<{
    careerId: string;
    snapshot: CareerSnapshot;
    sources: CareerSource[];
    resources: ResourceEdits;
  }>();
  const started = start?.careerId === careerId ? start : undefined;
  if (!started && career.data && draft.ready && !draft.isError) {
    setStart({
      careerId,
      snapshot: draft.snapshot ?? career.data.snapshot,
      sources: withDraftedSources(career.data.sources, draft.changes),
      resources: draftedResources(draft.changes),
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

  const initial: EditableCareer = saved
    ? normalizeDraft(saved)
    : career.data
      ? seedFromDetail(career.data.detail, career.data.pathway)
      : seedFromRow(row);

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
      draftSessionId={draft.sessionId}
      createdCareer={draft.createdCareer}
      stale={draft.stale}
      reloadLive={async () => {
        const { data } = await career.refetch();
        if (!data) return undefined;
        setStart({ careerId, snapshot: data.snapshot, sources: data.sources, resources: {} });
        return data;
      }}
      initial={initial}
      initialTab={TABS.find((t) => t === initialTab) ?? "Details"}
      savedAt={saved?.savedAt ?? null}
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
  initial,
  initialTab,
  savedAt,
  snapshot,
  initialSources,
  liveSources,
  initialResourceEdits,
  liveResources,
  pathwayId,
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
  draftSessionId: string | undefined;
  createdCareer: boolean;
  stale: boolean;
  /** Starts the form over from the live career, e.g. once its draft is gone. */
  reloadLive: () => Promise<{ snapshot: CareerSnapshot; sources: CareerSource[] } | undefined>;
  initial: EditableCareer;
  initialTab: Tab;
  savedAt: string | null;
}) {
  const saveDraft = useAdminStore((s) => s.saveDraft);
  const actions = useCareerDraftActions(row.id, draftSessionId);
  const [basics, setBasics] = useState(() => snapshot && toBasicsForm(snapshot.career));
  const [skills, setSkills] = useState(snapshot?.skills ?? []);
  // What the server has: the details and skills share one CAREER snapshot.
  const [savedCareer, setSavedCareer] = useState(() => JSON.stringify({ basics, skills }));
  const [sources, setSources] = useState(initialSources);
  const [savedSources, setSavedSources] = useState(() => JSON.stringify(initialSources));
  const [resourceEdits, setResourceEdits] = useState(initialResourceEdits);
  const [savedResources, setSavedResources] = useState(() => JSON.stringify(initialResourceEdits));
  const catalogue = useSkillsCatalogue();
  const [saveError, setSaveError] = useState<string>();
  const [problems, setProblems] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [form, setForm] = useState<EditableCareer>(initial);
  const [baseline, setBaseline] = useState(JSON.stringify(initial));
  const [lastSavedAt, setLastSavedAt] = useState(savedAt);
  const [attempted, setAttempted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const careerDirty = JSON.stringify({ basics, skills }) !== savedCareer;
  const localDirty = JSON.stringify(form) !== baseline;
  const sourcesDirty = JSON.stringify(sources) !== savedSources;
  const resourcesDirty = JSON.stringify(resourceEdits) !== savedResources;
  const serverDirty = careerDirty || sourcesDirty || resourcesDirty;
  const dirty = serverDirty || localDirty;
  const errors = basics ? validateBasics(basics) : {};
  const shownErrors = attempted ? errors : {};
  // The roadmap is still local; it only needs the chosen skills’ ids and names.
  const roadmapSkills = skills.map(({ skillId, importance }) => ({
    id: skillId,
    name: catalogue.data?.find((s) => s.id === skillId)?.name ?? "Unknown skill",
    description: "",
    importance: importance === "REQUIRED" ? ("required" as const) : ("nice" as const),
    topicIds: [],
    source: "",
    updatedAt: null,
  }));

  const touched = () => {
    setSubmitted(false);
    setSaveError(undefined);
  };
  const edit = (next: EditableCareer) => {
    setForm(next);
    touched();
  };
  const editBasics = (patch: Partial<CareerBasicsForm>) => {
    setBasics((current) => current && { ...current, ...patch });
    touched();
  };
  const editSkills = (next: CareerSnapshot["skills"]) => {
    setSkills(next);
    touched();
  };
  const editStages = (stages: RoadmapStage[]) => edit({ ...form, stages });
  const editResources = (next: ResourceEdits) => {
    setResourceEdits(next);
    touched();
  };
  const editSources = (next: CareerSource[]) => {
    setSources(next);
    touched();
  };

  const saveLocal = () => {
    const now = new Date().toISOString();
    saveDraft(row.id, { ...form, savedAt: now });
    setBaseline(JSON.stringify(form));
    setLastSavedAt(now);
  };

  /** Saves what changed, and submits it if asked. Failures keep the edits on the page. */
  const save = async ({ submit = false } = {}) => {
    setAttempted(true);
    setSaveError(undefined);
    setSubmitted(false);
    try {
      if (localDirty) saveLocal();
      if (!basics) return;
      if (Object.keys(errors).length > 0) {
        setTab("Details"); // Where the problems are shown.
        return;
      }

      let sessionId = actions.sessionId;
      if (serverDirty) {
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
          ],
          [
            ...sources.filter((source) => !changed(source)).map(toSourceChange),
            // New resources that were saved and then deleted.
            ...toResourceChanges(JSON.parse(savedResources) as ResourceEdits).filter(
              (change) => !resourceEdits[change.contentId],
            ),
          ],
        );
        sessionId = result.sessionId;
        setProblems(result.problems);
        setSavedCareer(JSON.stringify({ basics, skills }));
        setSavedSources(JSON.stringify(sources));
        setSavedResources(JSON.stringify(resourceEdits));
        setLastSavedAt(new Date().toISOString());
      }
      if (submit && sessionId) {
        await actions.submit(sessionId);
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
    const next = { basics: live && toBasicsForm(live.career), skills: live?.skills ?? [] };
    setBasics(next.basics);
    setSkills(next.skills);
    setSavedCareer(JSON.stringify(next));
    setAttempted(false);
    setProblems([]);
    touched();
  };

  const copyChanges = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ ...form, details: basics, skills, sources, resourceEdits }, null, 2));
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
            aria-describedby="submit-scope"
            disabled={actions.isPending || !basics || (!serverDirty && !actions.sessionId)}
            onClick={() => void save({ submit: true })}
          >
            Submit changes for review
          </Button>
        </div>
      </div>

      <p id="submit-scope" className="text-sm text-ink-muted sm:text-right">
        Roadmap changes aren’t included when you submit changes for review.
      </p>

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

        {tab === "Details" &&
          (basics ? (
            <DetailsTab basics={basics} errors={shownErrors} onChange={editBasics} />
          ) : (
            <p className="text-ink-muted">
              This career only exists in this browser, so its details can’t be edited.
            </p>
          ))}

        {tab === "Roadmap" && (
          <Banner tone="info" title="Not sent for review yet">
            Changes on this tab are saved in this browser only.
          </Banner>
        )}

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

        {tab === "Roadmap" && (
          <RoadmapTab
            stages={form.stages}
            skills={roadmapSkills}
            resources={form.resources}
            onChange={editStages}
          />
        )}

        {tab === "Resources" && (
          <ResourcesTab
            careerId={row.id}
            careerName={title}
            pathwayId={pathwayId}
            resources={liveResources}
            edits={resourceEdits}
            onChange={editResources}
          />
        )}

        {tab === "Sources" && <SourcesTab sources={sources} onChange={editSources} />}

        {tab === "History" && <HistoryTab />}
      </div>
    </main>
  );
}
