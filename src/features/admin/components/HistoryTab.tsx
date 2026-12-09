import { useState } from "react";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { Skeleton } from "../../../components/ui/Skeleton";
import { StateMessage } from "../../../components/ui/StateMessage";
import { formatDate } from "../admin.utils";
import type { CareerVersion } from "../adminCareers.types";
import { useCareerHistory } from "../hooks/useCareerHistory";
import { useCurrentMember } from "../hooks/useCurrentMember";

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}

/**
 * Published versions of a career, from the server. `careerId` is undefined for a
 * career that only exists in this browser, which has no history.
 */
export function HistoryTab({ careerId }: { careerId: string | undefined }) {
  const { canReview } = useCurrentMember();
  const history = useCareerHistory(careerId, canReview);
  const [viewing, setViewing] = useState<CareerVersion | null>(null);
  const versions = history.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">History</h2>
        <p className="mt-1 text-sm text-ink-muted">
          Every published change, who made it and who approved it.
        </p>
      </div>

      {!canReview ? (
        <StateMessage
          kind="empty"
          title="History is for reviewers"
          body="Only reviewers, publishers and admins can see a career’s published versions."
        />
      ) : !careerId ? (
        <StateMessage
          kind="empty"
          title="Nothing published yet"
          body="This career hasn’t been published, so it has no versions."
        />
      ) : history.isPending ? (
        <div aria-busy className="flex flex-col gap-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : history.isError ? (
        <StateMessage
          kind="error"
          title="Couldn’t load the history"
          body={history.error.message}
          action={<Button onClick={() => void history.refetch()}>Try again</Button>}
        />
      ) : versions.length === 0 ? (
        <StateMessage
          kind="empty"
          title="Nothing published yet"
          body="Versions appear here once changes to this career are published."
        />
      ) : (
        <section className="overflow-hidden rounded-3xl border border-line-strong">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-surface-muted text-ink-muted">
                <tr>
                  {["Version", "What changed", "Edited by", "Approved by", "Date"].map((h) => (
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
                {versions.map((v) => (
                  <tr key={v.sessionId}>
                    <td className="px-6 py-4">
                      <Badge tone={v.isLive ? "success" : "neutral"}>
                        v{v.version}
                        {v.isLive ? " · live" : ""}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 font-medium text-ink">{v.changeSummary}</td>
                    <td className="px-6 py-4 text-ink">{v.submittedBy ?? "—"}</td>
                    <td className="px-6 py-4 text-ink">{v.approvedBy ?? "—"}</td>
                    <td className="px-6 py-4 text-ink">{formatDate(v.publishedAt)}</td>
                    <td className="px-6 py-4 text-right">
                      <Button isPrimary={false} onClick={() => setViewing(v)}>
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {history.hasNextPage && (
            <div className="border-t border-line p-4">
              <Button
                isPrimary={false}
                disabled={history.isFetchingNextPage}
                onClick={() => void history.fetchNextPage()}
              >
                {history.isFetchingNextPage ? "Loading..." : "Load more"}
              </Button>
            </div>
          )}
          {history.isFetchNextPageError && (
            <p role="alert" className="px-6 pb-4 text-sm text-danger-700">
              We couldn’t load more versions. Try again.
            </p>
          )}
        </section>
      )}

      <Dialog
        open={viewing !== null}
        onOpenChange={(open) => !open && setViewing(null)}
        title={viewing ? `Version ${viewing.version}` : "Version"}
        description={viewing?.changeSummary}
      >
        {viewing && (
          <>
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              <Detail label="Edited by" value={viewing.submittedBy ?? "—"} />
              <Detail label="Approved by" value={viewing.approvedBy ?? "—"} />
              <Detail label="Published" value={formatDate(viewing.publishedAt)} />
              <Detail
                label="Size"
                value={`${viewing.revisionCount} ${viewing.revisionCount === 1 ? "change" : "changes"}`}
              />
            </dl>
            <div className="mt-6 flex justify-end">
              <Button isPrimary={false} onClick={() => setViewing(null)}>
                Close
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}
