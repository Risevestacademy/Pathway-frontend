import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import CareerIconTile from "@/features/explore/components/CareerIconTile";
import { SaveCareerButton } from "@/features/savedCareers/components/SaveCareerButton";
import type { Career } from "@/types/career.types";
import type { CareerListItem } from "../catalog.types";

// The link's ::after covers the card, so clicking anywhere on it opens the career.
const openLink =
  "inline-flex shrink-0 items-center gap-1.5 rounded-sm text-base font-semibold text-brand-600 outline-none group-hover:text-brand-700 after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-brand-500";

/** A career as shown in the catalogue and in saved careers. */
export function PathwayCard({
  career,
  detail,
  isRetired = false,
  isActivePathway = false,
}: {
  career: Pick<CareerListItem, "id" | "slug" | "title" | "description">;
  /** The career's own read, for the field and skills the list doesn't carry. */
  detail: Career | undefined;
  isRetired?: boolean;
  isActivePathway?: boolean;
}) {
  const skills = detail?.tags.slice(0, 3) ?? [];
  const badge = isRetired ? "No longer offered" : detail?.field?.name;
  const label = (
    <>
      Open Pathway{" "}
      <span className="sr-only">for {career.title}</span>
      <ArrowRight aria-hidden className="size-4" />
    </>
  );

  return (
    <article className="group relative flex h-full flex-col rounded-3xl border border-line bg-surface p-6 transition-shadow hover:shadow-raised motion-reduce:transition-none">
      <div className="flex items-start justify-between gap-3">
        {badge ? (
          <span className="inline-flex h-7 items-center rounded-lg bg-success-50 px-2 text-sm font-medium text-success-700">
            {badge}
          </span>
        ) : (
          <span />
        )}
        {/* Above the card's link. */}
        <SaveCareerButton
          careerId={career.id}
          title={career.title}
          className="relative z-10 -mt-1.5 -mr-1.5"
        />
      </div>

      <div className="mt-3 flex flex-1 items-center gap-3">
        <CareerIconTile slug={career.slug} size={56} />
        <div className="min-w-0">
          <h2 className="text-body-lg text-ink">{career.title}</h2>
          <p className="mt-1 text-base leading-5 text-grey-600">{career.description}</p>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-4 border-t border-grey-100 pt-6">
        <p className="min-w-0 truncate text-base font-medium text-grey-600">
          {skills.join(" · ")}
        </p>
        {/* A retired career has no public page, only the pathway of someone on it. */}
        {!isRetired ? (
          <Link to="/careers/$careerId" params={{ careerId: career.id }} className={openLink}>
            {label}
          </Link>
        ) : (
          isActivePathway && (
            <Link
              to="/my-pathway/$careerId/overview"
              params={{ careerId: career.id }}
              className={openLink}
            >
              {label}
            </Link>
          )
        )}
      </div>
    </article>
  );
}
