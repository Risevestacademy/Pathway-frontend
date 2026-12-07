import { useState } from "react";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import { displayLink, getSourceStatus, type SourceStatus } from "../admin.editor";
import { formatDate, paginate } from "../admin.utils";
import type { CareerSource } from "../careerSources";
import { Banner } from "./Banner";
import { Pagination } from "./Pagination";
import { SourceDialog } from "./SourceDialog";

const PAGE_SIZE = 6;

const STATUS_TONE: Record<SourceStatus["kind"], "success" | "warning" | "danger" | "neutral"> = {
  ok: "success",
  review: "warning",
  missing: "danger",
  unchecked: "neutral",
};

interface SourcesTabProps {
  sources: CareerSource[];
  onChange: (sources: CareerSource[]) => void;
}

/** Edits the sources the career already has; adding and removing isn't connected. */
export function SourcesTab({ sources, onChange }: SourcesTabProps) {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CareerSource | null>(null);

  const current = paginate(sources, page, PAGE_SIZE);
  const missing = sources.filter((s) => !s.url);

  const save = (source: CareerSource) => {
    onChange(sources.map((s) => (s.id === source.id ? source : s)));
    setEditing(null);
  };

  const markAllChecked = () => {
    const now = new Date().toISOString();
    onChange(sources.map((s) => (s.url ? { ...s, lastCheckedAt: now } : s)));
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">Sources</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Every figure and claim on this career points to one of these. Learners see them under
            “Where this comes from”. Adding and removing sources isn’t connected yet.
          </p>
        </div>
        <Button isPrimary={false} disabled={sources.length === 0} onClick={markAllChecked}>
          Mark all as checked
        </Button>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line-strong">
        {sources.length === 0 ? (
          <StateMessage
            kind="empty"
            title="No sources yet"
            body="This career’s figures don’t point to any source."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-surface-muted text-ink-muted">
                  <tr>
                    {["Source", "Last checked", "Status"].map((h) => (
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
                  {current.items.map((s) => {
                    const status = getSourceStatus({
                      link: s.url ?? "",
                      lastChecked: s.lastCheckedAt,
                      type: "",
                    });
                    return (
                      <tr key={s.id}>
                        <td className="px-6 py-4">
                          <p className="font-medium text-ink">{s.name}</p>
                          <p className="text-ink-muted">
                            {s.url ? displayLink(s.url) : "No link added"}
                          </p>
                        </td>
                        <td className="px-6 py-4 text-ink">
                          {s.lastCheckedAt ? formatDate(s.lastCheckedAt) : "Not checked"}
                        </td>
                        <td className="px-6 py-4">
                          <Badge tone={STATUS_TONE[status.kind]}>{status.label}</Badge>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Button isPrimary={false} onClick={() => setEditing(s)}>
                            {status.kind === "missing" ? "Fix" : "Edit"}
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
              total={sources.length}
              noun="sources"
              onPage={setPage}
            />
          </>
        )}
      </section>

      {missing.length > 0 && (
        <Banner
          tone="warning"
          title={`${missing.length} source${missing.length > 1 ? "s need" : " needs"} attention`}
        >
          {missing.map((s) => `“${s.name}”`).join(", ")} {missing.length > 1 ? "have" : "has"} no
          link, so learners can’t check {missing.length > 1 ? "them" : "it"}.
        </Banner>
      )}

      <SourceDialog source={editing} onSave={save} onClose={() => setEditing(null)} />
    </div>
  );
}
