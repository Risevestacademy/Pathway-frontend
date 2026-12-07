import { noticeText } from "../noticeText";
import { wordDiff, type DiffPart } from "../wordDiff";
import { Banner } from "./Banner";
import type {
  DiffFieldChange,
  DiffNotice,
  DiffValue,
  SessionDiff,
} from "../adminSessions.types";

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.length ? value.map(formatValue).join(", ") : "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * The readable name the server sends for an id, else the value itself. A value
 * that isn't wrapped in `value` is shown as it came, never as empty.
 */
function shown(value: DiffValue | null, label?: string) {
  if (label) return label;
  const wrapped = typeof value === "object" && value !== null && "value" in value;
  return formatValue(wrapped ? value.value : value);
}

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
          {noticeText(n)}
        </span>
      ))}
    </Banner>
  );
}

function Marked({ parts, as: Mark }: { parts: DiffPart[]; as: "del" | "ins" }) {
  return parts.map((part, i) =>
    part.changed ? (
      <Mark
        key={i}
        className={
          Mark === "del"
            ? "rounded-sm bg-danger-600/20 text-ink"
            : "rounded-sm bg-success-600/25 no-underline"
        }
      >
        {part.text}
      </Mark>
    ) : (
      part.text
    ),
  );
}

/** One field, with the words that differ marked on each side. */
function FieldChange({ change }: { change: DiffFieldChange }) {
  // A quiz's answer key is never shown, even if a value were sent.
  if (change.field === "correctIndex") return <p className="text-ink">Answer changed</p>;

  const before = shown(change.before, change.beforeLabel);
  const after = shown(change.after, change.afterLabel);
  // With one side empty, everything differs and marking it says nothing.
  const parts = before === "—" || after === "—" ? null : wordDiff(before, after);

  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      <div>
        <dt className="text-sm text-ink-muted">{change.label} before</dt>
        <dd className="field-control whitespace-pre-wrap text-ink-muted">
          {parts ? <Marked parts={parts.before} as="del" /> : before}
        </dd>
      </div>
      <div>
        <dt className="text-sm text-ink-muted">{change.label} after</dt>
        <dd className="field-control whitespace-pre-wrap text-ink">
          {parts ? <Marked parts={parts.after} as="ins" /> : after}
        </dd>
      </div>
    </dl>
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
                <FieldChange key={change.field} change={change} />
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
