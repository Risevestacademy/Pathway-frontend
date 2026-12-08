import briefcaseIcon from "@/assets/icons/briefcase-icon.svg";
import { PathwayHero } from "@/components/PathwayHero";
import { Button, LinkButton } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { StateMessage } from "@/components/ui/StateMessage";
import CareerFrame from "@/features/careerDetail/components/CareerFrame";
import { LazyPathwayCard } from "@/features/catalog/components/LazyPathwayCard";
import ExploreTabs from "@/features/explore/components/ExploreTabs";
import { usePageTitle } from "@/lib/a11y/usePageTitle";
import { useSavedCareers } from "../hooks/useSavedCareers";

const grid = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";
export default function SavedCareersPage() {
  usePageTitle("Saved careers");
  const { query } = useSavedCareers();
  const careers = query.data ?? [];

  return (
    <CareerFrame>
      <ExploreTabs current="saved" />

      <PathwayHero
        headingId="saved-heading"
        title="Saved Careers"
        description="Different careers side by side. The same facts for each career, so you can see where they differ."
      >
        <LinkButton to="/careers/compare" size="lg" className="mt-6">
          Compare careers
        </LinkButton>
      </PathwayHero>

      <div className="mt-6">
        {query.isError ? (
          <StateMessage
            kind="error"
            title="We couldn’t load your saved careers"
            body="Check your connection and try again."
            action={<Button onClick={() => void query.refetch()}>Try again</Button>}
          />
        ) : !query.data ? (
          <div role="status" aria-label="Loading your saved careers" className={grid}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-64 rounded-3xl" />
            ))}
          </div>
        ) : careers.length === 0 ? (
          <NothingSaved />
        ) : (
          <ul className={grid}>
            {careers.map((career) => (
              <li key={career.id}>
                <LazyPathwayCard
                  career={career}
                  isRetired={career.isRetired}
                  isActivePathway={career.isActivePathway}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </CareerFrame>
  );
}

function NothingSaved() {
  return (
    <section className="flex flex-col items-center rounded-3xl border border-line px-6 py-14 text-center">
      <img src={briefcaseIcon} alt="" aria-hidden draggable={false} className="size-24" />
      <h2 className="mt-6 font-display text-2xl font-medium text-ink">No saved careers yet</h2>
      <p className="mt-3 max-w-72 text-ink-muted">
        Careers you save will show up here, ready to compare.
      </p>
      <LinkButton to="/careers" size="lg" className="mt-6 w-full max-w-72">
        Explore careers
      </LinkButton>
    </section>
  );
}
