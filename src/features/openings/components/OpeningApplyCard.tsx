import clsx from "clsx";
import { useId } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Bookmark, ExternalLink } from "lucide-react";
import { LandingButton, LandingLinkButton } from "@/features/landing/components/LandingButton";
import { landingButtonStyles } from "@/features/landing/landingButton.styles";
import { useRemoveOpportunity, useSaveOpportunity } from "@/features/opportunities/hooks/useSave";
import type { Opportunity } from "@/features/opportunities/opportunities.type";
import { formatDate } from "@/features/opportunities/opportunities.util";
import { analytics } from "@/lib/monitoring/events";
import { queryKeys } from "@/lib/queryKeys";
import { selectIsAuthenticated, useAuthStore } from "@/lib/stores/authStore";
import { OPENING_DETAIL } from "../openings.copy";
import { applyNote } from "../openings.utils";

const chip = "inline-flex rounded-full border border-brand-100 bg-white px-3 py-2 font-landing-body text-[14px] text-grey-600";

/**
 * "How it fits your path", Apply and Save. The API doesn't say how a listing relates to the
 * visitor's own pathway (the design's "builds on step 5 of your … pathway"), so this shows the
 * careers it's linked to and the skills it uses.
 */
export default function OpeningApplyCard({ opening }: { opening: Opportunity }) {
  const headingId = useId();
  const closed = opening.status === "CLOSED";
  const careers = opening.careers ?? [];
  const skills = opening.skills ?? [];

  const trackApply = () => analytics.trackFeature.applyClicked(opening.id, opening.title, opening.organisation);

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby={headingId} className="rounded-[28px] border border-brand-300 bg-brand-50 p-6 sm:p-8">
        <h2
          id={headingId}
          className="font-landing-display text-[1.75rem] leading-[1.1] font-bold tracking-[-0.02em] text-brand-900"
        >
          {OPENING_DETAIL.fits}
        </h2>

        {careers.length > 0 ? (
          <div className="mt-4 font-landing-body text-base leading-6 text-grey-600">
            <p>{OPENING_DETAIL.careersIntro}</p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {careers.map((career) => (
                <li key={career.id}>
                  <Link
                    to="/explore/$careerId"
                    params={{ careerId: career.id }}
                    className="focus-ring rounded-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
                  >
                    {career.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-4 font-landing-body text-base leading-6 text-grey-600">{OPENING_DETAIL.noCareers}</p>
        )}

        {skills.length > 0 && (
          <ul aria-label={OPENING_DETAIL.skills} className="mt-5 flex flex-wrap gap-2">
            {skills.map((skill) => (
              <li key={skill.id} className={chip}>
                {skill.name}
              </li>
            ))}
          </ul>
        )}

        {closed ? (
          <div className="mt-6 rounded-2xl bg-white p-4 font-landing-body">
            <p className="font-medium text-ink">{OPENING_DETAIL.closedTitle(formatDate(opening.deadline))}</p>
            <p className="mt-1 text-[15px] text-grey-600">{OPENING_DETAIL.closedBody}</p>
            {/* The source listing, so it can still be checked (PRD FR-12). */}
            <a
              href={opening.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring mt-3 inline-flex w-fit items-center gap-1.5 rounded-sm text-[15px] font-medium text-brand-700 underline underline-offset-2"
            >
              {OPENING_DETAIL.original}
              <ExternalLink aria-hidden className="size-4" />
              <span className="sr-only">{OPENING_DETAIL.newTab}</span>
            </a>
          </div>
        ) : (
          <>
            <a
              href={opening.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={trackApply}
              onAuxClick={(event) => {
                if (event.button === 1) trackApply();
              }}
              className={landingButtonStyles({ variant: "primary", size: "lg", className: "mt-6 w-full" })}
            >
              {OPENING_DETAIL.apply}
              <ExternalLink aria-hidden className="size-4" />
              <span className="sr-only">{OPENING_DETAIL.newTab}</span>
            </a>
            <p className="mt-4 text-center font-landing-body text-[15px] text-grey-600">
              {applyNote(opening.status, opening.deadline)}
            </p>
          </>
        )}
      </section>

      <SaveButton opening={opening} />
    </div>
  );
}

/** Saving needs an account, so a visitor is sent to log in and brought back here. */
function SaveButton({ opening }: { opening: Opportunity }) {
  const signedIn = useAuthStore(selectIsAuthenticated);
  const queryClient = useQueryClient();
  const saved = Boolean(opening.isSaved);

  const setSaved = (value: boolean) =>
    queryClient.setQueryData<Opportunity>(queryKeys.opportunities.detail(opening.id, true), (old) =>
      old ? { ...old, isSaved: value } : old,
    );
  const save = useSaveOpportunity(() => setSaved(true));
  const remove = useRemoveOpportunity(() => setSaved(false));
  const pending = save.isPending || remove.isPending;

  const icon = (
    <Bookmark
      aria-hidden
      className={clsx("size-4", saved ? "fill-brand-500 stroke-brand-500" : "stroke-grey-500")}
    />
  );

  if (!signedIn) {
    return (
      <LandingLinkButton
        to="/login"
        search={{ redirect: `/openings/${opening.id}` }}
        variant="secondary"
        className="w-full"
      >
        {icon}
        {OPENING_DETAIL.save}
      </LandingLinkButton>
    );
  }

  return (
    <>
      <LandingButton
        variant="secondary"
        aria-pressed={saved}
        disabled={pending}
        onClick={() => (saved ? remove.mutate(opening.id) : save.mutate(opening.id))}
        className="w-full"
      >
        {icon}
        {remove.isPending
          ? OPENING_DETAIL.removing
          : save.isPending
            ? OPENING_DETAIL.saving
            : saved
              ? OPENING_DETAIL.saved
              : OPENING_DETAIL.save}
      </LandingButton>
      {(save.isError || remove.isError) && (
        <p role="alert" className="text-center font-landing-body text-[14px] text-danger-600">
          {OPENING_DETAIL.saveError}
        </p>
      )}
    </>
  );
}
