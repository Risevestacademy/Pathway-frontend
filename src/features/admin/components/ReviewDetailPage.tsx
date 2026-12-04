import { useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { Badge } from "../../../components/ui/Badge";
import { Button, LinkButton } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import { useAuthStore } from "../../../lib/stores/authStore";
import {
  REVIEW_NOTE_MAX_LENGTH,
  type EditSession,
  type ReviewDecision,
  type SessionDiff,
} from "../adminSessions.types";
import { waitingLabel } from "../admin.workflow";
import { useCurrentMember } from "../hooks/useCurrentMember";
import {
  useEditSession,
  usePublishEditSession,
  useReviewEditSession,
  useSessionDiff,
} from "../hooks/useEditSessions";
import { Banner } from "./Banner";
import { TextAreaField } from "./FormFields";
import { SessionChanges } from "./SessionChanges";

export function ReviewDetailPage({ reviewId }: { reviewId: string }) {
  const session = useEditSession(reviewId);
  const diff = useSessionDiff(reviewId);

  if (session.data && diff.data) {
    return <Review session={session.data} diff={diff.data} />;
  }

  const error = session.error ?? diff.error;
  return (
    <Page>
      {error ? (
        <StateMessage
          kind="error"
          title="Changes unavailable"
          body={error.message}
          action={
            <Button
              isPrimary={false}
              disabled={session.isFetching || diff.isFetching}
              onClick={() => {
                void session.refetch();
                void diff.refetch();
              }}
            >
              Try again
            </Button>
          }
        />
      ) : (
        <StateMessage kind="loading" title="Loading the changes" />
      )}
    </Page>
  );
}

function Review({ session, diff }: { session: EditSession; diff: SessionDiff }) {
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.user?.id);
  const { canReview, canPublish, isAdmin } = useCurrentMember();
  const review = useReviewEditSession();
  const publish = usePublishEditSession();
  const [note, setNote] = useState("");

  const { status } = session;
  const inReview = status === "IN_REVIEW";
  const busy = review.isPending || publish.isPending;
  const noteTooLong = note.trim().length > REVIEW_NOTE_MAX_LENGTH;
  // The server refuses these too; this only saves a wasted click.
  const cannotGoLive = diff.stale || diff.blockers.length > 0;
  const blockedReason = !canReview
    ? "Only reviewers, publishers and admins can approve or send back changes."
    : !isAdmin && session.createdById === userId
      ? "You can’t approve or send back your own changes. Ask another reviewer."
      : null;
  const decisionDisabled = busy || noteTooLong || blockedReason !== null;
  const actionError = review.error ?? publish.error;

  const decide = (decision: ReviewDecision) => {
    publish.reset();
    review.mutate(
      { sessionId: session.id, decision, note: note.trim() || undefined },
      {
        // An approval stays here, so it can be published.
        onSuccess: () => {
          if (decision !== "APPROVED") void navigate({ to: "/admin/reviews" });
        },
      },
    );
  };

  return (
    <Page>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {diff.contextTitle}
          </h1>
          <p className="mt-2 text-ink-muted">
            Submitted by {diff.submittedBy ?? "someone with no name set"}
            {diff.submittedAt ? ` · ${waitingLabel(diff.submittedAt)} ago` : ""}
          </p>
          {diff.stale && status !== "PUBLISHED" && (
            <p className="mt-2">
              <Badge tone="warning">Out of date</Badge>
            </p>
          )}
        </div>
        <div className="flex gap-3">
          {inReview && (
            <>
              <Button
                isPrimary={false}
                disabled={decisionDisabled}
                onClick={() => decide("CHANGES_REQUESTED")}
              >
                Request changes
              </Button>
              <Button
                disabled={decisionDisabled || cannotGoLive}
                onClick={() => decide("APPROVED")}
              >
                Approve
              </Button>
            </>
          )}
          {status === "APPROVED" && canPublish && (
            <Button
              disabled={busy || cannotGoLive}
              onClick={() => {
                review.reset();
                publish.mutate(session.id);
              }}
            >
              Publish
            </Button>
          )}
        </div>
      </div>

      {actionError && (
        <Banner tone="danger" title="That didn’t work">
          {actionError.message}
        </Banner>
      )}
      <StatusBanner status={status} canPublish={canPublish} />
      {inReview && blockedReason && (
        <Banner tone="warning" title="You can’t decide on this one">
          {blockedReason}
        </Banner>
      )}
      {inReview && diff.stale && (
        <Banner tone="warning" title="The live content has changed">
          These changes can’t be approved. Request changes so the author can update them.
        </Banner>
      )}

      <SessionChanges diff={diff} />

      {inReview && (
        <section className="flex flex-col gap-5 rounded-3xl border border-line-strong p-6">
          <h2 className="font-display text-xl font-semibold text-ink">Your decision</h2>
          <TextAreaField
            label="Note to the author (optional)"
            value={note}
            onChange={setNote}
            placeholder="For example: please add the survey sample size"
            error={noteTooLong ? "Keep the note to 2,000 characters or fewer." : undefined}
          />
        </section>
      )}
    </Page>
  );
}

function StatusBanner({
  status,
  canPublish,
}: {
  status: EditSession["status"];
  canPublish: boolean;
}) {
  switch (status) {
    case "APPROVED":
      return (
        <Banner tone="info" title="Approved, not yet published">
          {canPublish
            ? "Publish to make these changes live."
            : "A publisher or admin can publish these changes."}
        </Banner>
      );
    case "PUBLISHED":
      return (
        <Banner tone="success" title="Published">
          These changes are live.
        </Banner>
      );
    case "CHANGES_REQUESTED":
      return (
        <Banner tone="warning" title="Changes requested">
          These changes were sent back to the author.
        </Banner>
      );
    case "REJECTED":
      return (
        <Banner tone="warning" title="Rejected">
          These changes were turned down.
        </Banner>
      );
    case "DRAFT":
      return (
        <Banner tone="info" title="Not submitted yet">
          The author is still working on these changes.
        </Banner>
      );
    default:
      return null;
  }
}

function Page({ children }: { children: ReactNode }) {
  return (
    <main id="main-content" className="flex flex-1 flex-col gap-6 px-page-mobile py-6 sm:px-page-tablet lg:p-8">
      <LinkButton isPrimary={false} to="/admin/reviews" className="self-start">
        <ChevronLeft className="size-4" aria-hidden />
        Back
      </LinkButton>
      {children}
    </main>
  );
}
