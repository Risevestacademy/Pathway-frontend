import { Info } from "lucide-react";
import { Badge } from "../../../components/ui/Badge";
import { Button, LinkButton } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import type { SessionContentType } from "../adminSessions.types";
import { waitingLabel } from "../admin.workflow";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { useReviewQueue } from "../hooks/useEditSessions";
import { PageHeader } from "./AdminLayout";
import { ReadyToPublish } from "./ReadyToPublish";

const CONTENT_TYPE_LABEL: Record<SessionContentType, string> = {
  CAREER: "Career",
  PATHWAY: "Pathway",
  PATHWAY_STAGE: "Stage",
  PATHWAY_STEP: "Step",
  PATHWAY_STEP_TASK: "Task",
  RESOURCE: "Resource",
  SKILL: "Skill",
  OUTLOOK: "Outlook",
  SOURCE: "Source",
  STAGE_QUIZ: "Stage quiz",
  QUIZ_QUESTION: "Quiz question",
};

export function ReviewsPage() {
  const {
    data: sessions,
    error,
    isPending,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    refetch,
  } = useReviewQueue();
  const { canPublish } = useCurrentMember();

  const retry = (action: () => unknown) => (
    <Button isPrimary={false} disabled={isFetching} onClick={() => void action()}>
      Try again
    </Button>
  );

  return (
    <main id="main-content" className="flex flex-1 flex-col gap-8 px-page-mobile py-6 sm:px-page-tablet lg:p-8">
      <PageHeader title="Inbox" subtitle="Changes waiting for approval" />

      <section className="overflow-hidden rounded-3xl border border-line-strong">
        {isPending ? (
          <StateMessage kind="loading" title="Loading your inbox" />
        ) : !sessions ? (
          <StateMessage
            kind="error"
            title="Review queue unavailable"
            body={error?.message}
            action={retry(refetch)}
          />
        ) : sessions.length === 0 ? (
          <StateMessage
            kind="empty"
            title="You’re all caught up"
            body="Changes submitted for review will show up here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-surface-muted text-ink-muted">
                <tr>
                  {["Change", "Type", "Submitted by", "Waiting"].map((h) => (
                    <th key={h} scope="col" className="px-6 py-4 font-medium">
                      {h}
                    </th>
                  ))}
                  <th scope="col" className="px-6 py-4">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="px-6 py-4">
                      <p className="font-medium text-ink">{s.contextTitle}</p>
                      <p className="text-ink-muted">
                        {s.revisionCount} change{s.revisionCount === 1 ? "" : "s"}
                      </p>
                      {s.stale && (
                        <p className="mt-1">
                          <Badge tone="warning">Out of date</Badge>
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <Badge tone="neutral">{CONTENT_TYPE_LABEL[s.contextType]}</Badge>
                    </td>
                    <td className="px-6 py-4 text-ink">{s.submittedBy ?? "Name not set"}</td>
                    <td className="px-6 py-4 text-ink">{waitingLabel(s.submittedAt)}</td>
                    <td className="px-6 py-4 text-right">
                      <LinkButton
                        isPrimary={false}
                        to="/admin/reviews/$reviewId"
                        params={{ reviewId: s.id }}
                      >
                        Review
                      </LinkButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* A refresh or next page that failed; what was loaded stays on screen. */}
        {sessions && error && (
          <div role="alert" className="flex flex-wrap items-center gap-3 border-t border-line px-6 py-4">
            <p className="text-sm text-ink-muted">{error.message}</p>
            {retry(hasNextPage ? fetchNextPage : refetch)}
          </div>
        )}
        {hasNextPage && !error && (
          <div className="flex justify-center border-t border-line px-6 py-4">
            <Button
              isPrimary={false}
              disabled={isFetchingNextPage}
              onClick={() => void fetchNextPage()}
            >
              Load more
            </Button>
          </div>
        )}

        <p className="flex items-center gap-2 border-t border-line px-6 py-4 text-sm text-ink-subtle">
          <Info className="size-4 shrink-0" aria-hidden />
          {sessions &&
            `${sessions.length}${hasNextPage ? "+" : ""} submission${
              sessions.length === 1 && !hasNextPage ? "" : "s"
            } waiting. `}
          Only admins can approve their own changes. Only reviewers, publishers and admins can approve.
        </p>
      </section>

      {canPublish && <ReadyToPublish />}
    </main>
  );
}
