import { useState } from "react";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import { displayLink } from "../admin.editor";
import {
  toDateInput,
  todayInput,
  type CareerSource,
  type SourceSnapshot,
} from "../careerContent";
import { formatDate, paginate } from "../admin.utils";
import { Banner } from "./Banner";
import { Pagination } from "./Pagination";
import { SourceDialog } from "./SourceDialog";

const PAGE_SIZE = 6;
/** A source checked longer ago than this is due another look. */
const CHECK_EVERY_MONTHS = 12;

type Status = { tone: "success" | "warning" | "danger" | "neutral"; label: string };

function sourceStatus(source: SourceSnapshot, now = new Date()): Status {
  if (!source.url) return { tone: "danger", label: "Missing link" };
  if (!source.lastCheckedAt) return { tone: "neutral", label: "Not checked" };
  const due = new Date(source.lastCheckedAt);
  due.setMonth(due.getMonth() + CHECK_EVERY_MONTHS);
  return due <= now
    ? { tone: "warning", label: "Check due" }
    : { tone: "success", label: "Up to date" };
}

interface SourcesTabProps {
  /** The live sources. */
  sources: CareerSource[];
  /** This draft's changes, by source id. */
  edits: Record<string, SourceSnapshot>;
  onEdit: (id: string, snapshot: SourceSnapshot) => void;
  onUndo: (id: string) => void;
}

export function SourcesTab({ sources, edits, onEdit, onUndo }: SourcesTabProps) {
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string>();

  const rows = sources.map((source) => ({
    source,
    current: edits[source.id] ?? source.live,
    edited: source.id in edits,
  }));
  const current = paginate(rows, page, PAGE_SIZE);
  const missing = rows.filter((row) => !row.current.url);
  const target = rows.find((row) => row.source.id === openId) ?? null;
  const uncheckedToday = rows.filter(
    ({ current: s }) => s.url && toDateInput(s.lastCheckedAt) !== todayInput(),
  );

  const markAllChecked = () => {
    const now = new Date().toISOString();
    for (const row of uncheckedToday) {
      onEdit(row.source.id, { ...row.current, lastCheckedAt: now });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-ink">Sources</h2>
          <Button isPrimary={false} disabled={uncheckedToday.length === 0} onClick={markAllChecked}>
            Mark all as checked
          </Button>
        </div>
        <p className="mt-1 text-sm text-ink-muted">
          Where this career’s salary, growth and demand figures come from. Learners see each
          source’s name, link and checked date beside the figures.
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          New sources can’t be added here yet: the server can only change sources that already
          exist.
        </p>
      </div>

      <section aria-label="Sources" className="overflow-hidden rounded-3xl border border-line-strong">
        {sources.length === 0 ? (
          <StateMessage
            kind="empty"
            title="No sources yet"
            body="Sources show here once the career’s figures cite them."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="bg-surface-muted text-ink-muted">
                  <tr>
                    {["Source", "Used for", "Link last checked", "Status"].map((h) => (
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
                  {current.items.map(({ source, current: s, edited }) => {
                    const status = sourceStatus(s);
                    return (
                      <tr key={source.id}>
                        <td className="px-6 py-4">
                          <p className="font-medium text-ink">{s.name}</p>
                          <p className="text-ink-muted">
                            {s.url ? displayLink(s.url) : "No link added"}
                          </p>
                        </td>
                        <td className="px-6 py-4 text-ink">{source.usedFor.join("; ")}</td>
                        <td className="px-6 py-4 text-ink">
                          {s.lastCheckedAt ? formatDate(s.lastCheckedAt) : "Not checked"}
                        </td>
                        <td className="px-6 py-4">
                          <span className="flex flex-wrap gap-2">
                            <Badge tone={status.tone}>{status.label}</Badge>
                            {edited && <Badge tone="warning">Changed</Badge>}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Button
                            isPrimary={false}
                            aria-label={`Edit ${s.name}`}
                            onClick={() => setOpenId(source.id)}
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
              total={rows.length}
              noun="sources"
              onPage={setPage}
            />
          </>
        )}
      </section>

      {missing.length > 0 && (
        <Banner
          tone="warning"
          title={`${missing.length} source${missing.length > 1 ? "s need" : " needs"} a link`}
        >
          {missing.map((row) => `“${row.current.name}”`).join(", ")}{" "}
          {missing.length > 1 ? "have" : "has"} no link, so learners can’t check{" "}
          {missing.length > 1 ? "them" : "it"}.
        </Banner>
      )}

      <SourceDialog
        target={target}
        onSave={(snapshot) => {
          if (target) onEdit(target.source.id, snapshot);
          setOpenId(undefined);
        }}
        onUndo={() => {
          if (target) onUndo(target.source.id);
          setOpenId(undefined);
        }}
        onClose={() => setOpenId(undefined)}
      />
    </div>
  );
}
