import { Banner } from "./Banner";
import type { DiffNotice, DiffValue, SessionDiff } from "../adminSessions.types";

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.length ? value.map(formatValue).join(", ") : "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** The readable name the server sends for an id, else the value itself. */
const shown = (value: DiffValue | null, label?: string) => label ?? formatValue(value?.value);

/** "quizQuestions" or "learning_outcomes" -> "Quiz questions". */
function sectionTitle(section: string) {
  const words = section
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function Notices({
  tone,
  title,
  notices,
}: {
  tone: "danger" | "warning";
  title: string;
  notices: DiffNotice[];
}) {
  if (notices.length === 0) return null;
  return (
    <Banner tone={tone} title={title}>
      {notices.map((n, i) => (
        <span key={i} className="block">
          {n.entityTitle ? `${n.entityTitle}: ` : ""}
          {n.message}
          {n.learnersAffected
            ? ` (${n.learnersAffected} learner${n.learnersAffected === 1 ? "" : "s"} affected)`
            : ""}
        </span>
      ))}
    </Banner>
  );
}

function EntityList({ title, items }: { title: string; items: { id: string; text: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="font-medium text-ink">{title}</h3>
      <ul className="mt-1 list-disc pl-5 text-ink-muted">
        {items.map((item) => (
          <li key={item.id}>{item.text}</li>
        ))}
      </ul>
    </div>
  );
}

/** What a session would change, with anything blocking it. */
export function SessionChanges({ diff }: { diff: SessionDiff }) {
  return (
    <>
      <Notices tone="danger" title="These changes can’t be published" notices={diff.blockers} />
      <Notices tone="warning" title="Check before approving" notices={diff.advisories} />

      {diff.sections.length === 0 && <p className="text-ink-muted">No changes to show.</p>}

      {diff.sections.map((section, index) => (
        // A section name can repeat, so it isn't a key on its own.
        <section
          key={`${section.section}-${section.contentType}-${index}`}
          className="flex flex-col gap-5 rounded-3xl border border-line-strong p-6"
        >
          <h2 className="font-display text-xl font-semibold text-ink">
            {sectionTitle(section.section)}
          </h2>

          {section.changed.map((entity) => (
            <div key={entity.entityId} className="flex flex-col gap-3">
              <h3 className="font-medium text-ink">{entity.entityTitle}</h3>
              {entity.changes.map((change) => (
                <dl key={change.field} className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-ink-muted">{change.label} before</dt>
                    <dd className="field-control whitespace-pre-wrap text-ink-muted">
                      {shown(change.before, change.beforeLabel)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-ink-muted">{change.label} after</dt>
                    <dd className="field-control whitespace-pre-wrap text-ink">
                      {shown(change.after, change.afterLabel)}
                    </dd>
                  </div>
                </dl>
              ))}
            </div>
          ))}

          <EntityList
            title="Added"
            items={section.added.map((e) => ({ id: e.id, text: e.title }))}
          />
          <EntityList
            title="Removed"
            items={section.removed.map((e) => ({ id: e.id, text: e.title }))}
          />
          <EntityList
            title="Reordered"
            items={section.moved.map((e) => ({
              id: e.id,
              text: `${e.title}, from ${e.fromOrder} to ${e.toOrder}`,
            }))}
          />
        </section>
      ))}
    </>
  );
}
