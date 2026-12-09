import { Badge } from "../../../components/ui/Badge";
import { Button, LinkButton } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import { formatDate } from "../admin.utils";
import { useApprovedQueue } from "../hooks/useEditSessions";

/**
 * Approved changes that aren't live yet. They've left the review queue, so this
 * is where they are published from; a career can't be edited again until then.
 */
export function ReadyToPublish() {
  const {
    data: sessions,
    error,
    isPending,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    refetch,
  } = useApprovedQueue();

  const retry = (action: () => unknown) => (
    <Button isPrimary={false} disabled={isFetching} onClick={() => void action()}>
      Try again
    </Button>
  );

  return (
    <section aria-labelledby="ready-to-publish" className="flex flex-col gap-4">
      <div>
        <h2 id="ready-to-publish" className="font-display text-2xl font-semibold text-ink">
          Ready to publish
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Approved changes that learners can’t see yet.
        </p>
      </div>

      <div className="overflow-hidden rounded-3xl border border-line-strong">
        {isPending ? (
          <StateMessage kind="loading" title="Loading approved changes" />
        ) : !sessions ? (
          <StateMessage
            kind="error"
            title="Approved changes unavailable"
            body={error?.message}
            action={retry(refetch)}
          />
        ) : sessions.length === 0 ? (
          <StateMessage
            kind="empty"
            title="Nothing to publish"
            body="Approved changes will show up here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-surface-muted text-ink-muted">
                <tr>
                  {["Change", "Approved by", "Approved on"].map((h) => (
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
                    <td className="px-6 py-4 text-ink">{s.approvedBy ?? "Name not set"}</td>
                    <td className="px-6 py-4 text-ink">{formatDate(s.approvedAt)}</td>
                    <td className="px-6 py-4 text-right">
                      <LinkButton
                        isPrimary={false}
                        to="/admin/reviews/$reviewId"
                        params={{ reviewId: s.id }}
                      >
                        Open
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
      </div>
    </section>
  );
}
