import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { fetchAdminCareer } from "../../../lib/api/adminCareers.api";
import { fetchSessionSnapshots } from "../../../lib/api/adminSessions.api";
import type { CareerSnapshot } from "../careerBasics";
import {
  useOpenDraftSession,
  useRebaseEditSession,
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

  return {
    ready,
    isError: draft.isError || snapshots.isError,
    sessionId: draft.data?.id,
    /** Discarding such a draft deletes the career too. */
    createdCareer: draft.data?.createdCareer ?? false,
    /** The live content has changed since the draft was started. */
    stale: diff.data?.stale ?? false,
    snapshot: saved?.snapshot as unknown as CareerSnapshot | undefined,
  };
}

const careerChange = (careerId: string, snapshot: CareerSnapshot) => ({
  contentType: "CAREER" as const,
  contentId: careerId,
  snapshot: snapshot as unknown as Record<string, unknown>,
});

/**
 * Moves a stale career draft onto the live version. Skills can't be edited here,
 * so the draft first takes the live ones, or publishing it would put old ones
 * back. Saving before rebasing means a failure leaves the draft stale, to retry.
 * Resolves to those skills.
 */
export function useUpdateCareerDraft(careerId: string) {
  const saveDraft = useSaveSessionDraft();
  const rebase = useRebaseEditSession();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      const [live, saved] = await Promise.all([
        fetchAdminCareer(careerId),
        fetchSessionSnapshots(sessionId),
      ]);
      const { skills } = live.snapshot;
      const draft = saved.find((s) => s.contentType === "CAREER")?.snapshot;
      if (draft) {
        const snapshot = { ...(draft as unknown as CareerSnapshot), skills };
        await saveDraft.mutateAsync({ sessionId, changes: [careerChange(careerId, snapshot)] });
      }
      await rebase.mutateAsync(sessionId);
      return skills;
    },
  });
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

  const save = async (snapshot: CareerSnapshot) => {
    const id = await open();
    const { validation } = await saveDraft.mutateAsync({
      sessionId: id,
      changes: [careerChange(careerId, snapshot)],
    });
    return { sessionId: id, problems: validation.flatMap((v) => v.problems) };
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
