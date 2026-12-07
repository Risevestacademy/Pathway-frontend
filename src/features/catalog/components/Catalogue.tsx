import { useDeferredValue, useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import clsx from "clsx";
import { Button } from "../../../components/ui/Button";
import { Skeleton } from "../../../components/ui/Skeleton";
import { StateMessage } from "../../../components/ui/StateMessage";
import { CAREER_LEVELS, type CareerLevel } from "../../../types/career.types";
import CareerFrame from "../../careerDetail/components/CareerFrame";
import ExploreTabs from "../../explore/components/ExploreTabs";
import { matchesQuery } from "../../explore/explore.utils";
import { NO_INTEREST, type CareerListItem } from "../catalog.types";
import {
  getCatalogueFilters,
  getCatalogueTabs,
  resolveView,
  type CatalogueView,
} from "../catalog.utils";
import { useSession } from "../../../lib/stores/session";
import { useCareers } from "../hooks/useCareers";
import { useFields } from "../hooks/useFields";
import { CareerFilterBar } from "./CareerFilterBar";
import { CatalogueEmptyState } from "./CatalogueEmptyState";
import { CatalogueTabs } from "./CatalogueTabs";
import { DiscoverHero } from "./DiscoverHero";
import { FilterSelect } from "./FilterSelect";
import { PathwayCard } from "./PathwayCard";
import { useCareerDetails } from "@/features/explore/hooks/useCareerDetails";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

const route = getRouteApi("/careers/");
const grid = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";

export default function Catalogue() {
  usePageTitle("Discover pathways");
  const { q } = route.useSearch();
  const navigate = route.useNavigate();
  const query = q ?? "";
  const deferredQuery = useDeferredValue(query);
  const setQuery = (value: string) =>
    void navigate({
      search: { q: value.trim() ? value : undefined },
      replace: true,
      resetScroll: false,
    });
  const { level, interest, setLevel, setInterest } = useSession();
  const levelLabel = CAREER_LEVELS.find((l) => l.id === level)?.label;

  const tabs = getCatalogueTabs(levelLabel, interest !== null);
  const [selectedView, setSelectedView] = useState<CatalogueView>(tabs[0].id);
  const view = resolveView(selectedView, tabs);

  const { data, isPending, isError, isPlaceholderData, refetch } = useCareers(
    getCatalogueFilters(view, level, interest),
  );

  const fields = useFields();

  const matches = (data ?? []).filter((career) =>
    matchesQuery([career.title, career.description], deferredQuery),
  );

  const interestLabel =
    fields.data?.find((f) => f.slug === interest)?.name ?? interest;

  const changeLevel = (next: string) => {
    setLevel(next as CareerLevel);
    setSelectedView(interest ? "recommended" : "level");
  };
  const changeInterest = (next: string) => {
    const nextInterest = next === NO_INTEREST ? null : next;
    setInterest(nextInterest);
    setSelectedView(nextInterest ? "recommended" : "level");
  };

  return (
    <CareerFrame>
      <ExploreTabs current="careers" />

      <DiscoverHero />

      <CareerFilterBar
        query={query}
        onQueryChange={setQuery}
        tabs={
          <CatalogueTabs tabs={tabs} value={view} onChange={setSelectedView} />
        }
      >
        <FilterSelect
          label="Level"
          placeholder="Choose"
          value={level ?? ""}
          onValueChange={changeLevel}
          options={CAREER_LEVELS.map((l) => ({ value: l.id, label: l.label }))}
        />
        <FilterSelect
          label="Interest"
          placeholder="Any field"
          value={interest ?? ""}
          onValueChange={changeInterest}
          disabled={!fields.data}
          options={[
            { value: NO_INTEREST, label: "Any field" },
            ...(fields.data ?? []).map((f) => ({
              value: f.slug,
              label: f.name,
            })),
          ]}
        />
      </CareerFilterBar>

      <div className="mt-6">
        {isPending ? (
          <LoadingGrid />
        ) : isError ? (
          <StateMessage
            kind="error"
            title="We couldn’t load careers"
            body="Something went wrong on our side or with your connection. Please try again."
            action={<Button onClick={() => refetch()}>Try again</Button>}
          />
        ) : (
          <div
            aria-busy={isPlaceholderData}
            className={clsx(
              "transition-opacity motion-reduce:transition-none",
              isPlaceholderData && "pointer-events-none opacity-60",
            )}
          >
            {data.length === 0 ? (
              <CatalogueEmptyState
                view={view}
                interestLabel={interestLabel}
                levelLabel={levelLabel}
                onShowAll={() => setSelectedView("all")}
                onRetry={() => void refetch()}
              />
            ) : matches.length === 0 ? (
              <StateMessage
                kind="no-match"
                title="No careers match your search"
                body="Try a different word, or clear the search to see every career in this view."
                action={
                  <Button isPrimary={false} onClick={() => setQuery("")}>
                    Clear search
                  </Button>
                }
              />
            ) : (
              <>
                {view === "recommended" && interestLabel && (
                  <RecommendationReason
                    levelLabel={levelLabel}
                    interestLabel={interestLabel}
                    onShowAll={() => setSelectedView("all")}
                  />
                )}
                <CareerGrid careers={matches} />
              </>
            )}
          </div>
        )}
      </div>
    </CareerFrame>
  );
}

/**
 * Why these careers are recommended (PRD FR-11). The rule is the level and interest they
 * chose, so naming both explains it fully; every other career stays one click away.
 */
function RecommendationReason({
  levelLabel,
  interestLabel,
  onShowAll,
}: {
  levelLabel: string | undefined;
  interestLabel: string;
  onShowAll: () => void;
}) {
  return (
    <p className="mb-4 text-body-md text-ink-muted">
      Recommended because {levelLabel ? "they match your level, " : "they match your interest, "}
      {levelLabel && (
        <>
          <span className="font-medium text-ink">{levelLabel}</span>, and your interest,{" "}
        </>
      )}
      <span className="font-medium text-ink">{interestLabel}</span>. Change them with the filters above, or{" "}
      <button
        type="button"
        onClick={onShowAll}
        className="focus-ring cursor-pointer rounded font-medium text-brand-600 underline underline-offset-2"
      >
        see all careers
      </button>
      .
    </p>
  );
}

function CareerGrid({ careers }: { careers: CareerListItem[] }) {
  // The list has no skills; each career's own read does.
  const details = useCareerDetails(careers.map((c) => c.id));

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {careers.length} {careers.length === 1 ? "career" : "careers"}
      </p>
      <ul className={grid}>
        {careers.map((c) => (
          <li key={c.id}>
            <PathwayCard career={c} detail={details.get(c.id)} />
          </li>
        ))}
      </ul>
    </>
  );
}

function LoadingGrid() {
  return (
    <div role="status">
      <p className="mb-4 text-body-md text-ink-muted">Loading careers…</p>
      <ul aria-hidden className={grid}>
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i}>
            <Skeleton className="h-64 rounded-3xl" />
          </li>
        ))}
      </ul>
    </div>
  );
}
