import { useState } from "react";
import type { CareerSnapshot } from "../careerBasics";
import type { ResourceSnapshot, SourceSnapshot } from "../careerContent";
import type { SessionChange, SessionContentType } from "../adminSessions.types";
import {
  useOpenDraftSession,
  useSessionDiff,
  useSaveSessionDraft,
  useSessionSnapshots,
  useStartEditSession,
  useSubmitEditSession,
} from "./useEditSessions";

/**
 * The signed-in person's draft of a career. `ready` waits for fresh answers, so a
 * form is never filled from a cached draft.
 */
export function useCareerDraft(careerId: string | undefined) {
  const draft = useOpenDraftSession("CAREER", careerId);
  const snapshots = useSessionSnapshots(draft.data?.id);

  const diff = useSessionDiff(draft.data?.id);

  const ready = draft.isFetchedAfterMount && (!draft.data || snapshots.isFetchedAfterMount);
  const saved = snapshots.data?.find((s) => s.contentType === "CAREER");
  const savedOf = <T>(contentType: SessionContentType): Record<string, T> =>
    Object.fromEntries(
      (snapshots.data ?? [])
        .filter((s) => s.contentType === contentType)
        .map((s) => [s.contentId, s.snapshot as unknown as T]),
    );

  return {
    ready,
    isError: draft.isError || snapshots.isError,
    sessionId: draft.data?.id,
    /** Discarding such a draft deletes the career too. */
    createdCareer: draft.data?.createdCareer ?? false,
    /** The live content has changed since the draft was started. */
    stale: diff.data?.stale ?? false,
    snapshot: saved?.snapshot as unknown as CareerSnapshot | undefined,
    /** Saved resource changes, by resource id. */
    resources: savedOf<ResourceSnapshot>("RESOURCE"),
    /** Saved source changes, by source id. */
    sources: savedOf<SourceSnapshot>("SOURCE"),
  };
}

const careerChange = (careerId: string, snapshot: CareerSnapshot): SessionChange => ({
  contentType: "CAREER" as const,
  contentId: careerId,
  snapshot: snapshot as unknown as Record<string, unknown>,
});

interface CareerDraftEdits {
  /** Left out when the details and skills haven't changed. */
  career?: CareerSnapshot;
  /** Other changed models, such as resources and sources. */
  changes?: SessionChange[];
  /** Saved changes to take back. */
  drop?: Pick<SessionChange, "contentType" | "contentId">[];
}

/** Saves and submits a career draft, opening the session on the first save. */
export function useCareerDraftActions(careerId: string, openSessionId: string | undefined) {
  const start = useStartEditSession();
  const saveDraft = useSaveSessionDraft();
  const submitSession = useSubmitEditSession();
  const [startedId, setStartedId] = useState<string>();
  const sessionId = openSessionId ?? startedId;

  const open = async () => {
    if (sessionId) return sessionId;
    const session = await start.mutateAsync({ contextType: "CAREER", contextId: careerId });
    if (session.status !== "DRAFT") {
      throw new Error("Changes to this career are already waiting to be reviewed or published.");
    }
    setStartedId(session.id);
    return session.id;
  };

  const save = async ({ career, changes = [], drop }: CareerDraftEdits) => {
    const id = await open();
    const { validation } = await saveDraft.mutateAsync({
      sessionId: id,
      changes: career ? [careerChange(careerId, career), ...changes] : changes,
      drop,
    });
    return { sessionId: id, validation };
  };

  const submit = async (id: string) => {
    await submitSession.mutateAsync(id);
    // That session is in review now; further edits need a new one.
    setStartedId(undefined);
  };

  return {
    sessionId,
    /** Forgets a session that no longer exists. */
    forget: () => setStartedId(undefined),
    save,
    submit,
    isPending: start.isPending || saveDraft.isPending || submitSession.isPending,
  };
}
