import { createFileRoute } from "@tanstack/react-router";
import { BeginRoadmapLink } from "@/features/careerDetail/components/BeginRoadmapLink";
import CareerLoader from "@/features/careerDetail/components/CareerLoader";
import CareerOverview from "@/features/careerDetail/components/CareerOverview";
import CareerProjection from "@/features/careerDetail/components/CareerProjection";
import CareerTabs, { type CareerTab } from "@/features/careerDetail/components/CareerTabs";
import { CareerHero } from "@/features/careerDetail/components/CareerHero";
import DetailSkeleton from "@/features/careerDetail/components/DetailSkeleton";
import { useCareerHeroMeta } from "@/features/careerDetail/hooks/useCareerHeroMeta";
import { BackLink } from "@/features/skillCheck/components/BackLink";
import { SkillGapEntry } from "@/features/skillCheck/components/SkillGapEntry";
import { useCareerHasSkills } from "@/features/skillCheck/hooks/useSkillCheck";
import type { Career } from "@/types/career.types";
import { analytics } from "@/lib/monitoring/events";
import { useEffect } from "react";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

export const Route = createFileRoute("/careers/$careerId/")({
  validateSearch: (search: Record<string, unknown>): { tab?: "projection" } =>
    search.tab === "projection" ? { tab: "projection" } : {},
  pendingComponent: DetailSkeleton,
  component: CareerRoute,
});

function CareerRoute() {
  const { careerId } = Route.useParams();
  const { tab = "overview" } = Route.useSearch();

  return (
    <CareerLoader careerId={careerId}>
      {(career) => <CareerPage career={career} tab={tab} />}
    </CareerLoader>
  );
}

function CareerPage({ career, tab }: { career: Career; tab: CareerTab }) {
  usePageTitle(career.title);
  const meta = useCareerHeroMeta(career);
  // Only offer a skill check when the roadmap lists skills to check.
  const withSkillCheck = useCareerHasSkills(career.roadmapId ? career.id : null) === true;
  const { id, title, interest, levels } = career;

  useEffect(() => {
    analytics.trackFeature.careerViewed(
      id,
      title,
      interest ?? "",
      levels ?? [],
    );
  }, [id, interest, levels, title]);

  useEffect(() => {
    if (tab !== "projection") return;
    analytics.trackFeature.careerDetailViewed(id, title, interest ?? "", levels ?? []);
  }, [tab, id, interest, levels, title]);

  return (
    <>
      <BackLink to="/careers" label="All careers" />
      <CareerHero career={career} {...meta}>
        <BeginRoadmapLink careerId={career.id} hasRoadmap={Boolean(career.roadmapId)} />
      </CareerHero>
      <CareerTabs careerId={career.id} current={tab} />
      <div className="mt-4 flex flex-col gap-4">
        {tab === "projection" ? (
          <CareerProjection career={career} />
        ) : (
          <>
            <CareerOverview career={career} />
            {withSkillCheck && (
              <SkillGapEntry
                title={career.title}
                roadmapId={career.roadmapId}
                careerId={career.id}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}
