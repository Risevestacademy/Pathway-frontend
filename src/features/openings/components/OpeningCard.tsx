import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";
import type { OpportunitySummary } from "@/features/opportunities/opportunities.type";
import { deadlineLabel } from "@/features/opportunities/opportunities.util";
import { metaLine, typeLabel } from "../openings.utils";
import { OpeningTypeIcon, StatusPill } from "./OpeningBits";

// The title link's ::after covers the card, making the whole card one link.
// The footer shows the deadline where the design has "Fits Data Analyst": list items carry no
// careers yet (backend request R-08), and the PRD asks cards for the date anyway (FR-12).
export default function OpeningCard({ opening }: { opening: OpportunitySummary }) {
  return (
    <article className="group relative flex h-full flex-col rounded-[24px] border border-grey-100 bg-white p-6 transition-shadow duration-200 hover:shadow-[0_12px_32px_rgb(16_16_29/0.06)] motion-reduce:transition-none">
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-[10px] border border-grey-100">
          <OpeningTypeIcon type={opening.type} className="size-5 text-grey-500" />
        </span>
        <StatusPill status={opening.status} deadline={opening.deadline} />
      </div>

      <p className="mt-4 font-landing-body text-[13px] text-grey-500">{typeLabel(opening.type)}</p>
      <h2 className="mt-1.5 font-landing-body text-lg leading-6 font-medium text-ink">
        <Link
          to="/openings/$openingId"
          params={{ openingId: opening.id }}
          className="rounded-sm outline-none after:absolute after:inset-0 after:rounded-[24px] focus-visible:after:ring-2 focus-visible:after:ring-brand-500"
        >
          {opening.title}
        </Link>
      </h2>
      <p className="mt-1 font-landing-body text-[15px] leading-5 text-grey-500">
        {metaLine([opening.organisation, opening.location])}
      </p>
      <p className="mt-4 line-clamp-3 font-landing-body text-[15px] leading-[22px] text-grey-500">{opening.summary}</p>

      <div className="mt-auto pt-5">
        <div className="flex items-center justify-between gap-4 border-t border-grey-100 pt-4">
          <p className="font-landing-body text-[13px] text-grey-500">{deadlineLabel(opening.deadline)}</p>
          <span
            aria-hidden
            className="grid size-8 shrink-0 place-items-center rounded-[8px] border-b-[3px] border-brand-700 bg-brand-600 text-white transition-colors duration-150 group-hover:bg-[color-mix(in_oklab,var(--color-brand-600),var(--color-brand-700)_25%)] motion-reduce:transition-none"
          >
            <ArrowRight className="size-4" />
          </span>
        </div>
      </div>
    </article>
  );
}

export function OpeningCardSkeleton() {
  return (
    <div aria-hidden className="flex flex-col rounded-[24px] border border-grey-100 bg-white p-6">
      <div className="flex justify-between">
        <Skeleton className="size-10 rounded-[10px]" />
        <Skeleton className="h-8 w-16 rounded-[8px]" />
      </div>
      <Skeleton className="mt-4 h-3 w-20" />
      <Skeleton className="mt-2 h-5 w-48" />
      <Skeleton className="mt-2 h-4 w-40" />
      <Skeleton className="mt-4 h-4 w-full" />
      <Skeleton className="mt-2 h-4 w-3/4" />
      <div className="mt-5 flex items-center justify-between border-t border-grey-100 pt-4">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="size-8 rounded-[8px]" />
      </div>
    </div>
  );
}
