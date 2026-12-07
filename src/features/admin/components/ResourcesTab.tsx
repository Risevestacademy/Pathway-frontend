import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import { fetchResourceSnapshot } from "../../../lib/api/adminResources.api";
import { formatDate, paginate } from "../admin.utils";
import {
  COST_LABEL,
  TYPE_LABEL,
  emptyResource,
  type CareerResource,
  type ResourceEdits,
  type ResourceSnapshot,
} from "../careerResources";
import { isTempId, type RoadmapStep } from "../careerRoadmap";
import { Banner } from "./Banner";
import { Pagination } from "./Pagination";
import { ResourceDialog } from "./ResourceDialog";

const PAGE_SIZE = 6;

interface ResourcesTabProps {
  careerId: string;
  careerName: string;
  /** Missing when the career has no roadmap, so it has no resources either. */
  pathwayId: string | undefined;
  resources: CareerResource[];
  edits: ResourceEdits;
  /** The drafted roadmap's steps, when known, for the usage count. */
  steps: RoadmapStep[] | undefined;
  /** The temp id the next new resource gets. */
  nextId: string;
  onChange: (edits: ResourceEdits) => void;
}

/** Adds, edits and deletes resources in the draft. Deleting withdraws a live one. */
export function ResourcesTab({
  careerId,
  careerName,
  pathwayId,
  resources,
  edits,
  steps,
  nextId,
  onChange,
}: ResourcesTabProps) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ id: string; value: ResourceSnapshot } | null>(null);
  const [checked, setChecked] = useState(false);

  // The rest of a resource is only loaded once someone wants to edit it.
  const load = useMutation({
    mutationFn: (resource: CareerResource) =>
      fetchResourceSnapshot(careerId, pathwayId ?? "", resource),
    onSuccess: (value, { id }) => setEditing({ id, value }),
  });

  const edit = (resource: CareerResource) => {
    load.reset();
    const drafted = edits[resource.id];
    if (drafted) setEditing({ id: resource.id, value: drafted });
    else load.mutate(resource);
  };

  const add = () => {
    load.reset();
    setEditing({ id: nextId, value: emptyResource() });
  };

  const remove = (id: string) => {
    const next = { ...edits };
    if (isTempId(id)) delete next[id];
    else if (editing) next[id] = { ...editing.value, status: "WITHDRAWN" };
    onChange(next);
    setEditing(null);
  };

  const shown = [
    ...resources.map((r) => ({ ...r, ...edits[r.id] })),
    ...Object.entries(edits)
      .filter(([id]) => isTempId(id))
      .map(([id, value]) => ({ ...value, id, stepIds: [] as string[] })),
  ].filter((r) => r.status !== "WITHDRAWN");
  const usage = (r: { id: string; stepIds: string[] }) =>
    steps ? steps.filter((s) => s.resourceIds.includes(r.id)).length : r.stepIds.length;
  const needle = query.trim().toLowerCase();
  const filtered = shown.filter((r) => r.title.toLowerCase().includes(needle));
  const current = paginate(filtered, page, PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">
            Resources for {careerName}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Learning links shown on roadmap steps. A change shows wherever the resource is used.
            Attach new resources to steps on the Roadmap tab.
          </p>
        </div>
        <div className="flex gap-3">
          <Button isPrimary={false} disabled={shown.length === 0} onClick={() => setChecked(true)}>
            Check links now
          </Button>
          <Button onClick={add}>Add resource</Button>
        </div>
      </div>

      {checked && (
        <Banner tone="info" title="Not connected yet">
          Checking links isn’t connected yet, so nothing was checked.
        </Banner>
      )}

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

      {load.isError && (
        <Banner tone="danger" title="Can’t edit this resource">
          {load.error.message}
        </Banner>
      )}

      <section className="overflow-hidden rounded-3xl border border-line-strong">
        {shown.length === 0 ? (
          <StateMessage
            kind="empty"
            title="No resources yet"
            body="Add learning links for learners to use on roadmap steps."
          />
        ) : filtered.length === 0 ? (
          <StateMessage kind="no-match" title="No resources match" body="Try a different search." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-surface-muted text-ink-muted">
                  <tr>
                    {["Resource", "Type", "Cost", "Last checked"].map((h) => (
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
                  {current.items.map((r) => (
                    <tr key={r.id}>
                      <td className="px-6 py-4">
                        <p className="font-medium text-ink">{r.title}</p>
                        <p className="text-ink-muted">
                          Used in {usage(r)} step{usage(r) === 1 ? "" : "s"}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-ink">{TYPE_LABEL[r.type]}</td>
                      <td className="px-6 py-4">
                        <Badge tone={r.costStatus === "PAID" ? "info" : "neutral"}>
                          {COST_LABEL[r.costStatus]}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-ink">{formatDate(r.lastCheckedDate)}</td>
                      <td className="px-6 py-4 text-right">
                        <Button
                          isPrimary={false}
                          disabled={load.isPending}
                          onClick={() => {
                            const live = resources.find((x) => x.id === r.id);
                            if (live) edit(live);
                            else setEditing({ id: r.id, value: edits[r.id] });
                          }}
                        >
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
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
        resource={editing?.value ?? null}
        isNew={Boolean(editing && isTempId(editing.id) && !edits[editing.id])}
        onDelete={() => editing && remove(editing.id)}
        onSave={(value) => {
          if (editing) onChange({ ...edits, [editing.id]: value });
          setEditing(null);
        }}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
