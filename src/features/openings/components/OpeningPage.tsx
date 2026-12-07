import clsx from "clsx";
import { useId, type ReactNode } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { AlertTriangle, SearchX } from "lucide-react";
import StateMessage from "@/components/StateMessage";
import { Skeleton } from "@/components/ui/Skeleton";
import { container } from "@/features/landing/landing.styles";
import { LandingButton, LandingLinkButton } from "@/features/landing/components/LandingButton";
import PublicPageLayout from "@/features/landing/components/PublicPageLayout";
import { ReportListingLink } from "@/features/opportunities/components/ReportListingLink";
import { isNotFound, useOpportunity } from "@/features/opportunities/hooks/useOpportunity";
import type { Opportunity } from "@/features/opportunities/opportunities.type";
import { deadlineLabel, formatDate } from "@/features/opportunities/opportunities.util";
import { usePageTitle } from "@/lib/a11y/usePageTitle";
import { OPENING_DETAIL, OPENINGS_LIST } from "../openings.copy";
import { metaLine, typeLabel } from "../openings.utils";
import AlertsCtaSection from "./AlertsCtaSection";
import OpeningApplyCard from "./OpeningApplyCard";
import { pillBase, StatusPill } from "./OpeningBits";

const route = getRouteApi("/openings/$openingId");

// The lavender band behind the nav continues into the hero's own background, so it fits a title of any length.
export default function OpeningPage() {
  const { openingId } = route.useParams();
  const { data: opening, isPending, isError, error, refetch } = useOpportunity(openingId);
  usePageTitle(opening?.title);

  return (
    <PublicPageLayout bandClassName="h-[120px]">
      {isPending ? (
        <DetailSkeleton />
      ) : isError ? (
        <div className={clsx(container, "pt-10 lg:pt-16")}>
          {isNotFound(error) ? (
            <StateMessage
              icon={SearchX}
              title={OPENING_DETAIL.notFoundTitle}
              body={OPENING_DETAIL.notFoundBody}
              action={
                <LandingLinkButton to="/openings" variant="secondary">
                  {OPENING_DETAIL.browse}
                </LandingLinkButton>
              }
            />
          ) : (
            <StateMessage
              icon={AlertTriangle}
              variant="error"
              title={OPENING_DETAIL.errorTitle}
              body={OPENING_DETAIL.errorBody}
              action={<LandingButton onClick={() => void refetch()}>{OPENING_DETAIL.retry}</LandingButton>}
            />
          )}
        </div>
      ) : (
        <OpeningDetail opening={opening} />
      )}

      <AlertsCtaSection />
    </PublicPageLayout>
  );
}

function OpeningDetail({ opening }: { opening: Opportunity }) {
  const closed = opening.status === "CLOSED";
  const responsibilities = opening.responsibilities ?? [];
  const audience = opening.audience ?? [];

  return (
    <>
      <section aria-labelledby="opening-heading" className="bg-brand-50">
        <div className={clsx(container, "pt-10 pb-14 lg:pt-[100px] lg:pb-24")}>
          <div className="flex flex-wrap gap-2">
            <span className={clsx(pillBase, "bg-brand-100 text-brand-700")}>{typeLabel(opening.type)}</span>
            <StatusPill status={opening.status} deadline={opening.deadline} />
          </div>
          <h1
            id="opening-heading"
            className="mt-3 font-landing-display text-[2.25rem] leading-[1.05] font-bold tracking-[-0.02em] text-ink sm:text-[3rem] lg:text-[3.5rem]"
          >
            {opening.title}
          </h1>
          <p className="mt-4 font-landing-body text-lg text-grey-500">
            {metaLine([opening.organisation, opening.location, opening.duration])}
          </p>
        </div>
      </section>

      <div
        className={clsx(
          container,
          "grid grid-cols-1 gap-6 pt-12 lg:grid-cols-[minmax(0,1fr)_336px] lg:items-start lg:pt-[120px]",
        )}
      >
        {/* First in the markup, so on phones Apply sits under the title rather than below every
            section, and the reading order matches what's on screen. Desktop moves it to the right column. */}
        <aside className="lg:sticky lg:top-28 lg:col-start-2 lg:row-start-1">
          <OpeningApplyCard opening={opening} />
        </aside>

        <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
          {responsibilities.length > 0 && (
            <DetailSection title={OPENING_DETAIL.responsibilities}>
              <NumberedList items={responsibilities} />
            </DetailSection>
          )}

          <DetailSection title={OPENING_DETAIL.audience}>
            {audience.length > 0 ? (
              <NumberedList items={audience} />
            ) : (
              <p className="font-landing-body text-base text-grey-500">{OPENING_DETAIL.noAudience}</p>
            )}
          </DetailSection>

          <DetailSection title={OPENING_DETAIL.payAndDates}>
            <p className="font-landing-body text-base font-medium text-grey-600">{opening.pay || OPENING_DETAIL.noPay}</p>
            <p className="mt-2 font-landing-body text-[15px] text-grey-500">
              {OPENING_DETAIL.start(formatDate(opening.startDate))}
            </p>
            <p className="mt-1 font-landing-body text-[15px] text-grey-500">{deadlineLabel(opening.deadline, closed)}</p>
          </DetailSection>

          <div className="mt-2 flex flex-col gap-3 font-landing-body">
            <p className="text-[15px] text-grey-500">{OPENINGS_LIST.confirm}</p>
            <ReportListingLink opportunity={opening} />
          </div>
        </div>
      </div>
    </>
  );
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-[24px] border border-grey-100 bg-white">
      <h2
        id={headingId}
        className="border-b border-grey-100 bg-brand-50 px-6 py-6 font-landing-body text-xl leading-6 font-medium text-ink"
      >
        {title}
      </h2>
      <div className="p-6">{children}</div>
    </section>
  );
}

function NumberedList({ items }: { items: string[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {items.map((item, index) => (
        <li key={index} className="flex items-start gap-3 font-landing-body">
          <span
            aria-hidden
            className="grid size-7 shrink-0 place-items-center rounded-md border border-brand-200 bg-brand-100 text-sm text-brand-600"
          >
            {index + 1}
          </span>
          <span className="pt-0.5 text-base leading-6 text-grey-600">{item}</span>
        </li>
      ))}
    </ol>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden>
      <div className="bg-brand-50">
        <div className={clsx(container, "pt-10 pb-14 lg:pt-[100px] lg:pb-24")}>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-24 rounded-[8px]" />
            <Skeleton className="h-8 w-28 rounded-[8px]" />
          </div>
          <Skeleton className="mt-4 h-12 w-2/3 max-w-[520px]" />
          <Skeleton className="mt-5 h-5 w-64" />
        </div>
      </div>
      <div className={clsx(container, "grid grid-cols-1 gap-6 pt-12 lg:grid-cols-[minmax(0,1fr)_336px] lg:pt-[120px]")}>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-[240px] rounded-[24px]" />
          <Skeleton className="h-[240px] rounded-[24px]" />
        </div>
        <Skeleton className="h-[380px] rounded-[28px]" />
      </div>
    </div>
  );
}
