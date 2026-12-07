import { useState } from "react";
import { Plus } from "lucide-react";
import { Button, LinkButton } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { StateMessage } from "../../../components/ui/StateMessage";
import { usePageTitle } from "../../../lib/a11y/usePageTitle";
import {
  AdminOpportunityError,
  type FetchAdminOpportunitiesParams,
} from "../../../lib/api/adminOpportunities.api";
import { useAuthStore } from "../../../lib/stores/authStore";
import { isAdminRole } from "../admin.utils";
import {
  OPPORTUNITY_STATUSES,
  OPPORTUNITY_TYPES,
  VERIFICATIONS,
  opportunityStatusLabel,
  typeLabel,
  verificationLabel,
  type AdminOpportunityListItem,
  type OpportunityStatus,
  type OpportunityStatusInput,
  type OpportunityType,
  type OpportunityVerification,
} from "../adminOpportunities.types";
import { useAdminOpportunityList, useOpportunityStatus } from "../hooks/useAdminOpportunities";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { PageHeader } from "./AdminLayout";
import { OpportunitiesTable, type OpportunityAction } from "./OpportunitiesTable";
import { OpportunityErrorAlert } from "./OpportunityErrorAlert";
import { Pagination } from "./Pagination";

const MAIN = "flex flex-1 flex-col gap-6 px-page-mobile py-6 sm:px-page-tablet lg:p-8";
const SUBTITLE = "Jobs, internships and programmes learners can apply to. Only verified listings are public.";
export const OPPORTUNITIES_PAGE_SIZE = 20;
/** "Not checked in 30+ days". */
export const STALE_AFTER_DAYS = 30;

interface Filters {
  verification: OpportunityVerification | "";
  type: OpportunityType | "";
  status: OpportunityStatus | "";
  stale: boolean;
}

const NO_FILTERS: Filters = { verification: "", type: "", status: "", stale: false };

function toParams(filters: Filters, page: number): FetchAdminOpportunitiesParams {
  return {
    ...(filters.verification && { verification: filters.verification }),
    ...(filters.type && { type: filters.type }),
    ...(filters.status && { status: filters.status }),
    ...(filters.stale && { lastCheckedOlderThanDays: STALE_AFTER_DAYS }),
    page,
    limit: OPPORTUNITIES_PAGE_SIZE,
  };
}

const STATUS_INPUT: Record<OpportunityAction, OpportunityStatusInput> = {
  verify: { verification: "VERIFIED" },
  withdraw: { verification: "WITHDRAWN" },
  reinstate: { verification: "VERIFIED" },
  check: { markChecked: true },
};

const DONE: Record<OpportunityAction, string> = {
  verify: "Verified",
  withdraw: "Withdrew",
  reinstate: "Reinstated",
  check: "Marked as checked:",
};

const FAILED: Record<OpportunityAction, string> = {
  verify: "Couldn’t verify",
  withdraw: "Couldn’t withdraw",
  reinstate: "Couldn’t reinstate",
  check: "Couldn’t mark as checked",
};

function FilterSelect<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: T | "";
  options: readonly { value: T; label: string }[];
  onChange: (value: T | "") => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T | "")}
        className="field-control w-full text-sm text-ink sm:w-48"
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function OpportunitiesPage() {
  usePageTitle("Opportunities");
  const { canReview, isAdmin } = useCurrentMember();
  const user = useAuthStore((s) => s.user);
  const canEdit = isAdminRole(user?.role);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const list = useAdminOpportunityList(toParams(filters, page));
  const status = useOpportunityStatus();
  const [withdrawing, setWithdrawing] = useState<AdminOpportunityListItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ title: string; error: AdminOpportunityError } | null>(null);

  const filtered =
    filters.verification !== "" || filters.type !== "" || filters.status !== "" || filters.stale;
  const setFilter = (patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };

  const data = list.data;
  const pageCount = data ? Math.max(1, Math.ceil(data.total / (data.limit || OPPORTUNITIES_PAGE_SIZE))) : 1;
  // A withdrawal under a filter can empty the last page.
  if (data && !list.isPlaceholderData && page > pageCount) setPage(pageCount);

  const canVerify = (item: AdminOpportunityListItem) =>
    isAdmin || !item.createdById || item.createdById !== user?.id;

  const run = async (item: AdminOpportunityListItem, action: OpportunityAction) => {
    setNotice(null);
    setFailure(null);
    try {
      await status.mutateAsync({ id: item.id, input: STATUS_INPUT[action] });
      setNotice(`${DONE[action]} “${item.title}”.`);
      return true;
    } catch (error) {
      const err =
        error instanceof AdminOpportunityError
          ? error
          : new AdminOpportunityError("Please try again.");
      if (action === "withdraw") throw err;
      setFailure({ title: `${FAILED[action]} “${item.title}”`, error: err });
      return false;
    }
  };

  const onAction = (item: AdminOpportunityListItem, action: OpportunityAction) => {
    if (action === "withdraw") {
      setNotice(null);
      setFailure(null);
      status.reset();
      setWithdrawing(item);
      return;
    }
    void run(item, action);
  };

  return (
    <main id="main-content" className={MAIN}>
      <PageHeader
        title="Opportunities"
        subtitle={SUBTITLE}
        action={
          canEdit && (
            <LinkButton to="/admin/opportunities/new">
              <Plus className="size-4" aria-hidden />
              Add listing
            </LinkButton>
          )
        }
      />

      <div role="group" aria-label="Filter listings" className="flex flex-wrap items-end gap-4">
        <FilterSelect
          id="filter-verification"
          label="Verification"
          value={filters.verification}
          options={VERIFICATIONS.map((v) => ({ value: v, label: verificationLabel(v) }))}
          onChange={(verification) => setFilter({ verification })}
        />
        <FilterSelect
          id="filter-type"
          label="Type"
          value={filters.type}
          options={OPPORTUNITY_TYPES.map((t) => ({ value: t, label: typeLabel(t) }))}
          onChange={(type) => setFilter({ type })}
        />
        <FilterSelect
          id="filter-status"
          label="Deadline status"
          value={filters.status}
          options={OPPORTUNITY_STATUSES.map((s) => ({ value: s, label: opportunityStatusLabel(s) }))}
          onChange={(s) => setFilter({ status: s })}
        />
        <label className="flex items-center gap-2 pb-2.5 text-sm text-ink">
          <input
            type="checkbox"
            checked={filters.stale}
            onChange={(e) => setFilter({ stale: e.target.checked })}
            className="size-4 accent-brand-600"
          />
          Not checked in {STALE_AFTER_DAYS}+ days
        </label>
        {filtered && (
          <Button isPrimary={false} onClick={() => setFilter(NO_FILTERS)}>
            Clear filters
          </Button>
        )}
      </div>

      {!canReview && (
        <p className="text-sm text-ink-muted">
          Reviewers, publishers and admins verify, withdraw and check listings. You can add and
          edit them.
        </p>
      )}

      {notice && (
        <p role="status" className="text-sm text-ink">
          {notice}
        </p>
      )}
      {failure && (
        <OpportunityErrorAlert
          title={failure.title}
          message={failure.error.message}
          problems={failure.error.problems}
        />
      )}

      <section
        aria-label="Listings"
        aria-busy={list.isFetching || undefined}
        className="overflow-hidden rounded-3xl border border-line-strong"
      >
        {list.isPending ? (
          <StateMessage kind="loading" title="Loading listings" />
        ) : list.isError ? (
          <StateMessage
            kind="error"
            title="Couldn’t load listings"
            body={list.error.message}
            action={<Button onClick={() => void list.refetch()}>Try again</Button>}
          />
        ) : list.data.items.length === 0 ? (
          filtered ? (
            <StateMessage
              kind="no-match"
              title="No listings match"
              body="Try different filters, or clear them to see every listing."
            />
          ) : (
            <StateMessage
              kind="empty"
              title="No listings yet"
              body="Add a listing to start. It stays a draft until a reviewer verifies it."
            />
          )
        ) : (
          <>
            <OpportunitiesTable
              items={list.data.items}
              canReview={canReview}
              canVerify={canVerify}
              busyId={status.isPending ? (status.variables?.id ?? null) : null}
              onAction={onAction}
            />
            <Pagination
              page={Math.min(page, pageCount)}
              pageCount={pageCount}
              shown={list.data.items.length}
              total={list.data.total}
              noun={list.data.total === 1 ? "listing" : "listings"}
              onPage={setPage}
            />
          </>
        )}
      </section>

      <WithdrawDialog
        listing={withdrawing}
        pending={status.isPending}
        error={status.error instanceof AdminOpportunityError ? status.error : null}
        onConfirm={(item) =>
          run(item, "withdraw").then(
            () => setWithdrawing(null),
            () => undefined,
          )
        }
        onClose={() => {
          status.reset();
          setWithdrawing(null);
        }}
      />
    </main>
  );
}

function WithdrawDialog({
  listing,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  listing: AdminOpportunityListItem | null;
  pending: boolean;
  error: AdminOpportunityError | null;
  onConfirm: (listing: AdminOpportunityListItem) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={listing !== null}
      onOpenChange={(open) => !open && onClose()}
      title={`Withdraw “${listing?.title ?? ""}”?`}
      description="It comes off the public Opportunities pages straight away. You can reinstate it later."
    >
      {listing && (
        <>
          {error && (
            <div className="mt-4">
              <OpportunityErrorAlert
                title="Couldn’t withdraw this listing"
                message={error.message}
                problems={error.problems}
              />
            </div>
          )}
          <div className="mt-6 flex gap-3">
            <Button
              className="!border-danger-700 !bg-danger-600"
              aria-disabled={pending || undefined}
              onClick={() => !pending && onConfirm(listing)}
            >
              {pending ? "Withdrawing..." : "Withdraw listing"}
            </Button>
            <Button isPrimary={false} onClick={onClose}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </Dialog>
  );
}
