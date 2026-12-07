import { Badge } from "../../../components/ui/Badge";
import { Button, LinkButton } from "../../../components/ui/Button";
import { formatDate } from "../admin.utils";
import {
  OPPORTUNITY_STATUS_TONE,
  VERIFICATION_TONE,
  opportunityStatusLabel,
  typeLabel,
  verificationLabel,
  type AdminOpportunityListItem,
} from "../adminOpportunities.types";

export type OpportunityAction = "verify" | "withdraw" | "reinstate" | "check";

const COLUMNS = ["Listing", "Type", "Verification", "Deadline", "Last checked", "Verified"];

interface OpportunitiesTableProps {
  items: AdminOpportunityListItem[];
  /** Reviewers, publishers and admins can verify, withdraw, reinstate and mark checked. */
  canReview: boolean;
  /** Whether the signed-in person may verify this listing (not their own, unless an admin). */
  canVerify: (item: AdminOpportunityListItem) => boolean;
  /** The listing with a request in flight, if any. */
  busyId: string | null;
  onAction: (item: AdminOpportunityListItem, action: OpportunityAction) => void;
}

function DeadlineCell({ item }: { item: AdminOpportunityListItem }) {
  if (!item.deadline) {
    return item.deadlineUnknown ? (
      <>
        <Badge tone={OPPORTUNITY_STATUS_TONE.ROLLING}>{opportunityStatusLabel("ROLLING")}</Badge>
        <p className="mt-1 text-ink-muted">No deadline</p>
      </>
    ) : (
      <p className="text-ink-muted">Not set yet</p>
    );
  }
  return (
    <>
      <Badge tone={OPPORTUNITY_STATUS_TONE[item.status] ?? "neutral"}>
        {opportunityStatusLabel(item.status)}
      </Badge>
      <p className="mt-1 text-ink">{formatDate(item.deadline)}</p>
    </>
  );
}

export function OpportunitiesTable({
  items,
  canReview,
  canVerify,
  busyId,
  onAction,
}: OpportunitiesTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1040px] text-left text-sm">
        <caption className="sr-only">Opportunity listings</caption>
        <thead className="bg-surface-muted text-ink-muted">
          <tr>
            {COLUMNS.map((h) => (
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
          {items.map((item) => {
            const busy = busyId === item.id;
            const toVerified = item.verification === "DRAFT" || item.verification === "WITHDRAWN";
            const blocked = toVerified && !canVerify(item);
            const noteId = `own-listing-${item.id}`;
            const act = (action: OpportunityAction) => {
              if (!busy) onAction(item, action);
            };

            return (
              <tr key={item.id}>
                <th scope="row" className="max-w-xs px-6 py-4 text-left font-normal">
                  <p className="font-medium text-ink">{item.title}</p>
                  <p className="text-ink-muted">
                    {item.organisation}
                    {item.location ? ` · ${item.location}` : ""}
                  </p>
                </th>
                <td className="px-6 py-4 text-ink">{typeLabel(item.type)}</td>
                <td className="px-6 py-4">
                  <Badge tone={VERIFICATION_TONE[item.verification] ?? "neutral"}>
                    {verificationLabel(item.verification)}
                  </Badge>
                </td>
                <td className="px-6 py-4">
                  <DeadlineCell item={item} />
                </td>
                <td className="px-6 py-4 text-ink">
                  {item.lastCheckedAt ? formatDate(item.lastCheckedAt) : "Never"}
                </td>
                <td className="px-6 py-4 text-ink">
                  {item.verifiedAt ? (
                    <>
                      <p>{item.verifier?.name ?? "A reviewer"}</p>
                      <p className="text-ink-muted">{formatDate(item.verifiedAt)}</p>
                    </>
                  ) : (
                    <span className="text-ink-muted">Not yet</span>
                  )}
                </td>
                <td className="px-6 py-4">
                  <div className="flex flex-wrap justify-end gap-2">
                    {canReview && item.verification === "DRAFT" && (
                      <Button
                        isPrimary={false}
                        aria-disabled={blocked || busy || undefined}
                        aria-describedby={blocked ? noteId : undefined}
                        className={blocked ? "cursor-not-allowed opacity-50" : undefined}
                        onClick={() => !blocked && act("verify")}
                      >
                        Verify{" "}<span className="sr-only">{item.title}</span>
                      </Button>
                    )}
                    {canReview && item.verification === "VERIFIED" && (
                      <Button
                        isPrimary={false}
                        aria-disabled={busy || undefined}
                        onClick={() => act("withdraw")}
                      >
                        Withdraw{" "}<span className="sr-only">{item.title}</span>
                      </Button>
                    )}
                    {canReview && item.verification === "WITHDRAWN" && (
                      <Button
                        isPrimary={false}
                        aria-disabled={blocked || busy || undefined}
                        aria-describedby={blocked ? noteId : undefined}
                        className={blocked ? "cursor-not-allowed opacity-50" : undefined}
                        onClick={() => !blocked && act("reinstate")}
                      >
                        Reinstate{" "}<span className="sr-only">{item.title}</span>
                      </Button>
                    )}
                    {canReview && (
                      <Button
                        isPrimary={false}
                        aria-disabled={busy || undefined}
                        onClick={() => act("check")}
                      >
                        Mark checked{" "}<span className="sr-only">{item.title}</span>
                      </Button>
                    )}
                    <LinkButton
                      isPrimary={false}
                      to="/admin/opportunities/$opportunityId"
                      params={{ opportunityId: item.id }}
                    >
                      Edit{" "}<span className="sr-only">{item.title}</span>
                    </LinkButton>
                  </div>
                  {canReview && blocked && (
                    <p id={noteId} className="mt-2 max-w-60 text-right text-xs text-ink-muted ml-auto">
                      You added this listing, so another reviewer has to verify it.
                    </p>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
