import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import {
  discardEditSession,
  fetchSessionSnapshots,
  openEditSession,
  saveSessionDraft,
} from "../../../lib/api/adminSessions.api";
import { queryKeys } from "../../../lib/queryKeys";
import { formatDate } from "../admin.utils";
import { useMySessions, useSessionReviews } from "../hooks/useEditSessions";
import { Banner } from "./Banner";

/**
 * Tells an editor their latest changes to this career were sent back, with what
 * the reviewer said. A sent-back session can't be edited, so "Start a new draft"
 * copies its changes into a fresh one.
 */
export function ChangesRequestedNotice({
  careerId,
  onStarted,
}: {
  careerId: string;
  /** The new draft is open and holds the copied changes. */
  onStarted: () => void;
}) {
  const queryClient = useQueryClient();
  const sessions = useMySessions("CAREER", careerId);
  const [showAll, setShowAll] = useState(false);
  const latest = sessions.data?.[0];
  const reviews = useSessionReviews(latest?.id, showAll);

  const start = useMutation({
    mutationFn: async (fromId: string) => {
      // Read first, so a failed read leaves nothing behind.
      const saved = await fetchSessionSnapshots(fromId);
      const session = await openEditSession({ contextType: "CAREER", contextId: careerId });
      try {
        if (saved.length > 0) {
          await saveSessionDraft(
            session.id,
            saved.map(({ contentType, contentId, snapshot }) => ({
              contentType,
              contentId,
              snapshot,
            })),
          );
        }
      } catch (error) {
        // An empty draft would block opening another, so take it back.
        await discardEditSession(session.id).catch(() => undefined);
        throw error;
      }
      return session;
    },
    // Show what the server now has, e.g. if that empty draft couldn't be taken back.
    onError: () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.sessions.all }),
    onSuccess: async (session) => {
      // Only now, so the editor never fills its form from a draft that is still empty.
      queryClient.setQueryData(
        queryKeys.admin.sessions.openDraft("CAREER", careerId),
        session,
      );
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.sessions.all });
      onStarted();
    },
  });

  if (latest?.status !== "CHANGES_REQUESTED") return null;

  const review = latest.latestReview;
  return (
    <Banner
      tone="warning"
      title="Changes requested"
      actions={
        <>
          <Button disabled={start.isPending} onClick={() => start.mutate(latest.id)}>
            {start.isPending ? "Starting..." : "Start a new draft from these changes"}
          </Button>
          <Button isPrimary={false} aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>
            See all reviews
          </Button>
        </>
      }
    >
      {review?.reviewer ?? "A reviewer"} sent your changes back
      {review ? ` on ${formatDate(review.createdAt)}` : ""}.{" "}
      {review?.note ? <>“{review.note}”</> : "They didn’t leave a note."}
      {start.isError && (
        <span role="alert" className="mt-2 block text-danger-700">
          {start.error.message}
        </span>
      )}
      {showAll && (
        <span className="mt-3 block">
          {reviews.isPending && <span>Loading reviews...</span>}
          {reviews.isError && <span role="alert">{reviews.error.message}</span>}
          {reviews.data?.map((r) => (
            <span key={r.id} className="mt-2 block border-t border-line pt-2">
              <span className="block font-medium">
                {r.reviewer ?? "A reviewer"} · {formatDate(r.createdAt)}
              </span>
              <span className="block">{r.note ?? "No note."}</span>
            </span>
          ))}
        </span>
      )}
    </Banner>
  );
}
