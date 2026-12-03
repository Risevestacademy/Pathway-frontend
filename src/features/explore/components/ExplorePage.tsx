import clsx from "clsx";
import { useDeferredValue, useMemo } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { AlertTriangle, SearchX } from "lucide-react";
import StateMessage from "@/components/StateMessage";
import { useCareers } from "@/features/catalog/hooks/useCareers";
import { useFields } from "@/features/catalog/hooks/useFields";
import { toApiLevel } from "@/features/catalog/catalog.types";
import { container } from "@/features/landing/landing.styles";
import { LandingButton } from "@/features/landing/components/LandingButton";
import PublicPageLayout from "@/features/landing/components/PublicPageLayout";
import { EXPLORE_LIST } from "../explore.copy";
import type { ExploreSearch } from "../explore.search";
import { matchesQuery } from "../explore.utils";
import { useCareerDetails } from "../hooks/useCareerDetails";
import CareerFilters from "./CareerFilters";
import ExploreCareerCard, { ExploreCareerCardSkeleton } from "./ExploreCareerCard";
import ExploreHero from "./ExploreHero";
import PathwayCtaSection from "./PathwayCtaSection";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

const route = getRouteApi("/explore/");

// The API has no search, so the query filters the returned list; stage and field go to the API.
export default function ExplorePage() {
  usePageTitle("Explore careers");
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const query = search.q ?? "";
  const deferredQuery = useDeferredValue(query);

  const setSearch = (patch: Partial<ExploreSearch>) =>
    void navigate({
      search: (prev) => {
        const next = { ...prev, ...patch };
        return {
          q: next.q?.trim() ? next.q : undefined,
          level: next.level,
          field: next.field,
        };
      },
      replace: true,
      resetScroll: false,
    });

  const params = { level: toApiLevel(search.level ?? null), interest: search.field };
  const careers = useCareers(params);
  const fields = useFields();
  const list = useMemo(() => careers.data ?? [], [careers.data]);
  const details = useCareerDetails(list.map((career) => career.id));

  // Only list fields are searched, so results are complete as soon as the list arrives.
  const visible = list.filter((career) => matchesQuery([career.title, career.description], deferredQuery));

  const hasFilters = Boolean(search.q || search.level || search.field);

  return (
    <PublicPageLayout bandClassName="h-[520px] md:h-[620px] lg:h-[750px]">
      <ExploreHero />

      <section
        id={EXPLORE_LIST.anchor}
        aria-label="Careers"
        className="scroll-mt-28 pt-12 lg:pt-20"
      >
        <div className={container}>
          <CareerFilters
            query={query}
            level={search.level}
            field={search.field}
            fields={fields.data ?? []}
            onQueryChange={(q) => setSearch({ q })}
            onLevelChange={(level) => setSearch({ level })}
            onFieldChange={(field) => setSearch({ field })}
          />

          {/* Announces how many careers match after a search or filter change,
              rather than re-reading every card. Always mounted so it's heard. */}
          <p className="sr-only" aria-live="polite">
            {careers.isSuccess && visible.length > 0
              ? `${visible.length} ${visible.length === 1 ? "career" : "careers"}`
              : ""}
          </p>
          <div className="mt-14 lg:mt-20" aria-busy={careers.isFetching}>
            {careers.isError ? (
              <StateMessage
                icon={AlertTriangle}
                variant="error"
                headingLevel={2}
                title={EXPLORE_LIST.errorTitle}
                body={EXPLORE_LIST.errorBody}
                action={<LandingButton onClick={() => void careers.refetch()}>{EXPLORE_LIST.retry}</LandingButton>}
              />
            ) : careers.isPending ? (
              <div role="status">
                <p className="mb-5 text-base text-grey-600">{EXPLORE_LIST.loading}</p>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {Array.from({ length: 4 }, (_, i) => (
                    <ExploreCareerCardSkeleton key={i} />
                  ))}
                </div>
              </div>
            ) : visible.length === 0 && !hasFilters ? (
              <StateMessage
                icon={SearchX}
                headingLevel={2}
                title={EXPLORE_LIST.noCareersTitle}
                body={EXPLORE_LIST.noCareersBody}
                action={
                  <LandingButton variant="secondary" onClick={() => void careers.refetch()}>
                    {EXPLORE_LIST.checkAgain}
                  </LandingButton>
                }
              />
            ) : visible.length === 0 ? (
              <StateMessage
                icon={SearchX}
                headingLevel={2}
                title={EXPLORE_LIST.emptyTitle}
                body={EXPLORE_LIST.emptyBody}
                action={
                  <LandingButton
                    variant="secondary"
                    onClick={() => setSearch({ q: undefined, level: undefined, field: undefined })}
                  >
                    {EXPLORE_LIST.clearFilters}
                  </LandingButton>
                }
              />
            ) : (
              <ul
                className={clsx(
                  // grid-cols-1 caps the column at the container; an implicit one grows to the cards' nowrap rows.
                  "grid grid-cols-1 gap-5 md:grid-cols-2",
                  "transition-opacity duration-200 motion-reduce:transition-none",
                  careers.isPlaceholderData && "opacity-60",
                )}
              >
                {visible.map((career) => (
                  <li key={career.id} className="flex">
                    <div className="w-full">
                      <ExploreCareerCard career={career} detail={details.get(career.id)} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <PathwayCtaSection />
    </PublicPageLayout>
  );
}
