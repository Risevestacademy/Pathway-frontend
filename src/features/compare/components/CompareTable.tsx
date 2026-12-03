import clsx from "clsx";
import { useId, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { PathwaySummary } from "@/features/explore/hooks/useCareerPathway";
import type { Career } from "@/types/career.types";
import { COMPARE } from "../compare.copy";
import { commonSkills, mismatchNote, stepCountLabel } from "../compare.utils";
import {
  ExamplesCell,
  FirstStepCell,
  OutlookCell,
  PayCell,
  SkillChips,
  bodyText,
  type ComparisonQuery,
} from "./CompareCells";
import StartAction from "./StartAction";

type PathwayQuery = UseQueryResult<PathwaySummary | null>;

interface CompareTableProps {
  first: Career;
  second: Career;
  firstPathway: PathwayQuery;
  secondPathway: PathwayQuery;
  /** The backend's comparison, for pay, hiring demand and whether they can be compared. */
  comparison: ComparisonQuery;
}

const R = COMPARE.result;

export const columns =
  "md:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[12rem_minmax(0,1fr)_minmax(0,1fr)]";
export const cardsPad = "md:px-[calc(1.5rem+1px)] lg:px-[calc(2rem+1px)]";
const rowPad = "px-4 sm:px-6 lg:px-8";

export default function CompareTable({
  first,
  second,
  firstPathway,
  secondPathway,
  comparison,
}: CompareTableProps) {
  const careers = [first, second];
  const shared = commonSkills(first.tags, second.tags);
  const payNote = mismatchNote(comparison.data?.outlook?.salary);
  const demandNote = mismatchNote(comparison.data?.outlook?.demand);

  return (
    <div
      role="table"
      aria-label={`${R.tableLabel}: ${first.title} and ${second.title}`}
      className="overflow-hidden rounded-[28px] border border-grey-100 bg-surface"
    >
      <div role="rowgroup" className="sr-only">
        <div role="row">
          <span role="columnheader">Fact</span>
          {careers.map((career) => (
            <span key={career.id} role="columnheader">
              {career.title}
            </span>
          ))}
        </div>
      </div>

      <div role="rowgroup">
        <Row label={R.rows.whatYouDo}>
          {careers.map((career) => (
            <Cell key={career.id} career={career}>
              <p className={bodyText}>{career.roleSummary || R.notYet}</p>
            </Cell>
          ))}
        </Row>

        <Row label={R.rows.examples}>
          {careers.map((career) => (
            <Cell key={career.id} career={career}>
              <ExamplesCell career={career} />
            </Cell>
          ))}
        </Row>

        <Row label={R.rows.pay} note={payNote}>
          {careers.map((career) => (
            <Cell key={career.id} career={career}>
              <PayCell careerId={career.id} comparison={comparison} />
            </Cell>
          ))}
        </Row>

        <Row
          label={R.rows.outlook}
          note={demandNote && `Hiring demand: ${demandNote.charAt(0).toLowerCase()}${demandNote.slice(1)}`}
        >
          {careers.map((career) => (
            <Cell key={career.id} career={career}>
              <OutlookCell career={career} comparison={comparison} />
            </Cell>
          ))}
        </Row>

        <Row label={R.rows.skills}>
          {careers.map((career) => (
            <Cell key={career.id} career={career}>
              <SkillChips skills={career.tags} />
            </Cell>
          ))}
        </Row>

        <Row label={R.rows.common}>
          <div role="cell" aria-colspan={2} className="col-span-2 min-w-0">
            <SkillChips skills={shared} tone="shared" emptyText={R.noCommonSkills} />
          </div>
        </Row>

        <Row label={R.rows.roadmap}>
          {careers.map((career) => (
            <Cell key={career.id} career={career}>
              <p className={bodyText}>{roadmapText(career)}</p>
            </Cell>
          ))}
        </Row>

        <Row label={R.rows.firstStep}>
          <Cell career={first}>
            <FirstStepCell pathway={firstPathway} />
          </Cell>
          <Cell career={second}>
            <FirstStepCell pathway={secondPathway} />
          </Cell>
        </Row>

        <Row label={R.rows.start} hideLabel>
          {careers.map((career) => (
            <Cell key={career.id} career={career}>
              <StartAction career={career} />
            </Cell>
          ))}
        </Row>
      </div>
    </div>
  );
}

function Row({
  label,
  hideLabel = false,
  note,
  children,
}: {
  label: string;
  hideLabel?: boolean;
  /** A warning across both cells. Read with the row's label, not as a third column. */
  note?: string | null | false;
  children: ReactNode;
}) {
  const noteId = useId();
  return (
    <div
      role="row"
      className={clsx(
        "grid grid-cols-2 gap-x-4 gap-y-3 border-t border-grey-100 py-5 first:border-t-0 md:gap-x-6 md:py-6",
        rowPad,
        columns,
      )}
    >
      <div
        role="rowheader"
        aria-describedby={note ? noteId : undefined}
        className={clsx(
          "col-span-2 text-base leading-6 font-medium text-ink md:col-span-1",
          hideLabel && "sr-only",
        )}
      >
        {label}
      </div>
      {hideLabel && <div aria-hidden className="hidden md:block" />}
      {children}
      {note && <RowNote id={noteId}>{note}</RowNote>}
    </div>
  );
}

/** A warning across both careers' cells, e.g. that their figures can't be compared (PRD FR-11). */
function RowNote({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div
      id={id}
      className="col-span-2 rounded-[10px] bg-warning-50 px-3 py-2 text-sm leading-5 text-warning-700 md:col-start-2"
    >
      {children}
    </div>
  );
}

function Cell({ career, children }: { career: Career; children: ReactNode }) {
  return (
    <div role="cell" className="min-w-0 wrap-anywhere">
      <span aria-hidden className="mb-1.5 block text-sm leading-5 font-medium text-ink md:hidden">
        {career.title}
      </span>
      {children}
    </div>
  );
}

function roadmapText(career: Career): string {
  if (!career.roadmapId) return R.roadmapSoon;
  return career.roadmapStepCount != null ? stepCountLabel(career.roadmapStepCount) : R.notYet;
}