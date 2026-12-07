import { useState } from "react";
import clsx from "clsx";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { Skeleton } from "../../../components/ui/Skeleton";
import { StateMessage } from "../../../components/ui/StateMessage";
import {
  COST_STATUS_LABEL,
  RESOURCE_KIND_LABEL,
  RESOURCE_STATUS_LABEL,
  type CareerResource,
  type ResourceSnapshot,
} from "../careerContent";
import { formatDate, paginate } from "../admin.utils";
import { Pagination } from "./Pagination";
import { ResourceDialog } from "./ResourceDialog";

const PAGE_SIZE = 6;

type Filter = "all" | "active" | "withdrawn" | "changed";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "withdrawn", label: "Withdrawn" },
  { id: "changed", label: "Changed" },
];

const pill = (active: boolean) =>
  clsx(
    "rounded-lg px-3 py-1.5 text-sm font-medium focus-ring",
    active ? "bg-brand-100 text-brand-800" : "bg-surface-muted text-ink-muted hover:bg-grey-100",
  );

interface ResourcesTabProps {
  careerName: string;
  /** The live resources. */
  resources: CareerResource[];
  /** This draft's changes, by resource id. */
  edits: Record<string, ResourceSnapshot>;
  /** True while the current descriptions and reasons are still loading. */
  loading: boolean;
  onEdit: (id: string, snapshot: ResourceSnapshot) => void;
  onUndo: (id: string) => void;
}

export function ResourcesTab({
  careerName,
  resources,
  edits,
  loading,
  onEdit,
  onUndo,
}: ResourcesTabProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string>();

  const rows = resources.map((resource) => ({
    resource,
    current: edits[resource.id] ?? resource.live,
    edited: resource.id in edits,
  }));
  const matches = (row: (typeof rows)[number], f: Filter) =>
    f === "all" ||
    (f === "changed" ? row.edited : row.current.status === (f === "active" ? "ACTIVE" : "WITHDRAWN"));
  const q = query.trim().toLowerCase();
  const filtered = rows.filter(
    (row) => matches(row, filter) && (!q || row.current.title.toLowerCase().includes(q)),
  );
  const current = paginate(filtered, page, PAGE_SIZE);
  const target = rows.find((row) => row.resource.id === openId) ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">
          Resources for {careerName}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          The learning links on this career’s roadmap steps. Record why each one belongs and when
          you last checked its link; learners see both. Withdraw one that’s broken, or replace its
          link.
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          New resources can’t be added here yet: the server can only change resources that
          already exist.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Search resources"
          aria-label="Search resources"
          className="w-full rounded-xl border border-line px-4 py-2.5 text-sm placeholder:text-ink-placeholder focus-ring sm:w-72"
        />
        <div role="group" aria-label="Filter resources" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => {
                setFilter(f.id);
                setPage(1);
              }}
              className={pill(filter === f.id)}
            >
              {f.label} {rows.filter((row) => matches(row, f.id)).length}
            </button>
          ))}
        </div>
      </div>

      <section
        aria-label="Resources"
        aria-busy={loading || undefined}
        className="overflow-hidden rounded-3xl border border-line-strong"
      >
        {loading ? (
          <div className="flex flex-col gap-3 p-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : resources.length === 0 ? (
          <StateMessage
            kind="empty"
            title="No resources yet"
            body="Resources show here once the roadmap’s steps link to them."
          />
        ) : filtered.length === 0 ? (
          <StateMessage
            kind="no-match"
            title="No resources match"
            body="Try a different search or filter."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="bg-surface-muted text-ink-muted">
                  <tr>
                    {["Resource", "Type", "Cost", "Status", "Link last checked"].map((h) => (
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
                  {current.items.map(({ resource, current: r, edited }) => {
                    const used = resource.stepTitles.length;
                    return (
                      <tr key={resource.id}>
                        <td className="px-6 py-4">
                          <p className="font-medium text-ink">{r.title}</p>
                          <p className="text-ink-muted">
                            {r.provider} · used in {used} step{used === 1 ? "" : "s"}
                          </p>
                        </td>
                        <td className="px-6 py-4 text-ink">{RESOURCE_KIND_LABEL[r.type] ?? r.type}</td>
                        <td className="px-6 py-4">
                          <Badge tone={r.costStatus === "PAID" ? "info" : "neutral"}>
                            {COST_STATUS_LABEL[r.costStatus] ?? r.costStatus}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          <span className="flex flex-wrap gap-2">
                            <Badge tone={r.status === "WITHDRAWN" ? "danger" : "success"}>
                              {RESOURCE_STATUS_LABEL[r.status]}
                            </Badge>
                            {edited && <Badge tone="warning">Changed</Badge>}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-ink">{formatDate(r.lastCheckedDate)}</td>
                        <td className="px-6 py-4 text-right">
                          <Button
                            isPrimary={false}
                            aria-label={`Edit ${r.title}`}
                            onClick={() => setOpenId(resource.id)}
                          >
                            Edit
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={current.page}
              pageCount={current.pageCount}
              shown={current.items.length}
              total={filtered.length}
              noun="resources"
              onPage={setPage}
            />
          </>
        )}
      </section>

      <ResourceDialog
        target={target}
        onSave={(snapshot) => {
          if (target) onEdit(target.resource.id, snapshot);
          setOpenId(undefined);
        }}
        onUndo={() => {
          if (target) onUndo(target.resource.id);
          setOpenId(undefined);
        }}
        onClose={() => setOpenId(undefined)}
      />
    </div>
  );
}
