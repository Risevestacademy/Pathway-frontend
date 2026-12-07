import clsx from "clsx";
import { getRouteApi } from "@tanstack/react-router";
import { AlertTriangle, Info, SearchX } from "lucide-react";
import StateMessage from "@/components/StateMessage";
import { useCareers } from "@/features/catalog/hooks/useCareers";
import { container } from "@/features/landing/landing.styles";
import { LandingButton, LandingLinkButton } from "@/features/landing/components/LandingButton";
import PublicPageLayout from "@/features/landing/components/PublicPageLayout";
import { useOpportunities } from "@/features/opportunities/hooks/useOpportunities";
import type { FetchOpportunitiesParams } from "@/features/opportunities/opportunities.type";
import { usePageTitle } from "@/lib/a11y/usePageTitle";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { OPENINGS_LIST } from "../openings.copy";
import type { OpeningsSearch } from "../openings.search";
import AlertsCtaSection from "./AlertsCtaSection";
import OpeningCard, { OpeningCardSkeleton } from "./OpeningCard";
import OpeningFilters from "./OpeningFilters";
import OpeningsHero from "./OpeningsHero";
import OpeningsPager from "./OpeningsPager";

const route = getRouteApi("/openings/");

/** Two rows of three, as the design has it. */
export const PAGE_SIZE = 6;

// The public listings, from the same API as the in-app /opportunities page, which stays as it is.
export default function OpeningsPage() {
  usePageTitle("Opportunities");
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const query = search.q ?? "";
  const page = search.page ?? 1;
  // The API searches, so wait for typing to pause rather than sending every keystroke.
  const debouncedQuery = useDebouncedValue(query.trim(), 300);

  // Any filter change starts again from the first page.
  const setFilters = (patch: Partial<OpeningsSearch>) =>
    void navigate({
      search: (prev) => {
        const next = { ...prev, ...patch };
        return { q: next.q?.trim() ? next.q : undefined, type: next.type, career: next.career };
      },
      replace: true,
      resetScroll: false,
    });

  const params: FetchOpportunitiesParams = {
    type: search.type,
    careerId: search.career,
    search: debouncedQuery || undefined,
    limit: PAGE_SIZE,
  };
  const list = useOpportunities({ ...params, page });
  const items = list.data ?? [];
  // There's no total, so fetch the next page ahead to know whether it exists. It's also cached for the click.
  const next = useOpportunities({ ...params, page: page + 1 }, { enabled: items.length === PAGE_SIZE });
  const hasNext = items.length === PAGE_SIZE && (next.data?.length ?? 0) > 0;
  const careers = useCareers({});

  const hasFilters = Boolean(search.q || search.type || search.career);
  const from = (page - 1) * PAGE_SIZE + 1;

  return (
    <PublicPageLayout bandClassName="h-[120px]" bandColorClassName="bg-landing-sticker-cream">
      <OpeningsHero />

      <section id={OPENINGS_LIST.anchor} aria-label="Openings" className="scroll-mt-28 pt-12 lg:pt-20">
        <div className={container}>
          <OpeningFilters
            query={query}
            type={search.type}
            career={search.career}
            careers={careers.data ?? []}
            onQueryChange={(q) => setFilters({ q })}
            onTypeChange={(type) => setFilters({ type })}
            onCareerChange={(career) => setFilters({ career })}
          />

          {/* Announces the result after a search or filter change, rather than re-reading every card. */}
          <p className="sr-only" aria-live="polite">
            {list.isSuccess && items.length > 0 ? OPENINGS_LIST.showing(from, from + items.length - 1) : ""}
          </p>

          <div className="mt-14 lg:mt-20" aria-busy={list.isFetching}>
            {list.isError ? (
              <StateMessage
                icon={AlertTriangle}
                variant="error"
                headingLevel={2}
                title={OPENINGS_LIST.errorTitle}
                body={OPENINGS_LIST.errorBody}
                action={<LandingButton onClick={() => void list.refetch()}>{OPENINGS_LIST.retry}</LandingButton>}
              />
            ) : list.isPending ? (
              <div role="status">
                <p className="mb-5 font-landing-body text-base text-grey-600">{OPENINGS_LIST.loading}</p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: PAGE_SIZE }, (_, i) => (
                    <OpeningCardSkeleton key={i} />
                  ))}
                </div>
              </div>
            ) : items.length === 0 && page > 1 ? (
              <StateMessage
                icon={SearchX}
                headingLevel={2}
                title={OPENINGS_LIST.pageEmptyTitle}
                body={OPENINGS_LIST.pageEmptyBody}
                action={
                  <LandingLinkButton to="/openings" search={(prev) => ({ ...prev, page: undefined })} variant="secondary">
                    {OPENINGS_LIST.firstPage}
                  </LandingLinkButton>
                }
              />
            ) : items.length === 0 && hasFilters ? (
              <StateMessage
                icon={SearchX}
                headingLevel={2}
                title={OPENINGS_LIST.emptyTitle}
                body={OPENINGS_LIST.emptyBody}
                action={
                  <LandingButton
                    variant="secondary"
                    onClick={() => setFilters({ q: undefined, type: undefined, career: undefined })}
                  >
                    {OPENINGS_LIST.clearFilters}
                  </LandingButton>
                }
              />
            ) : items.length === 0 ? (
              <StateMessage
                icon={SearchX}
                headingLevel={2}
                title={OPENINGS_LIST.noneTitle}
                body={OPENINGS_LIST.noneBody}
                action={
                  <LandingButton variant="secondary" onClick={() => void list.refetch()}>
                    {OPENINGS_LIST.checkAgain}
                  </LandingButton>
                }
              />
            ) : (
              <>
                <ul
                  className={clsx(
                    "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3",
                    "transition-opacity duration-200 motion-reduce:transition-none",
                    list.isPlaceholderData && "opacity-60",
                  )}
                >
                  {items.map((opening) => (
                    <li key={opening.id} className="flex">
                      <div className="w-full">
                        <OpeningCard opening={opening} />
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                  <p className="flex items-center gap-2 font-landing-body text-[15px] text-grey-500">
                    <Info aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
                    {OPENINGS_LIST.confirm}
                  </p>
                  <div className="flex items-center gap-4">
                    <p aria-hidden className="font-landing-body text-[15px] whitespace-nowrap text-grey-600">
                      {OPENINGS_LIST.showing(from, from + items.length - 1)}
                    </p>
                    <OpeningsPager page={page} hasNext={hasNext} />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <AlertsCtaSection />
    </PublicPageLayout>
  );
}
