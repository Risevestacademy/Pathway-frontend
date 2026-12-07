import clsx from "clsx";
import { Link } from "@tanstack/react-router";
import { container, eyebrow } from "@/features/landing/landing.styles";
import { landingButtonStyles } from "@/features/landing/landingButton.styles";
import { hashScrollOptions } from "@/features/landing/landing.utils";
import { OPENINGS_HERO, OPENINGS_LIST } from "../openings.copy";

const squiggle = {
  stroke: "#ffe69c",
  strokeWidth: 10,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  fill: "none",
} as const;

// The cream band continues PublicPageLayout's, which covers the strip behind the nav, so it fits
// whatever height the copy wraps to. The squiggles use the 1440px design's page px, so x 720 is the
// centre and they sit 98px (the nav's margin and height) above this section. Both are placed from
// the centre, so on narrower screens they keep clear of the heading and run off the edges instead.
export default function OpeningsHero() {
  return (
    <section aria-labelledby="openings-heading" className="relative overflow-x-clip bg-landing-sticker-cream">
      <svg
        aria-hidden
        viewBox="-20 0 490 620"
        className="pointer-events-none absolute -top-[98px] left-[calc(50%-740px)] hidden w-[490px] lg:block"
      >
        <path d="M-20 160 H30 A160 160 0 0 1 190 320 V515 A86 86 0 0 0 362 515 V385 A90 90 0 0 1 452 295" {...squiggle} />
      </svg>
      <svg
        aria-hidden
        viewBox="995 -20 210 590"
        className="pointer-events-none absolute -top-[118px] left-[calc(50%+275px)] hidden w-[210px] lg:block"
      >
        <path d="M1195 -20 V368 A190 190 0 0 1 1005 558" {...squiggle} />
      </svg>

      <div
        className={clsx(container, "relative pt-[70px] pb-20 text-center md:pt-[110px] md:pb-28 lg:pt-[164px] lg:pb-[150px]")}
      >
        <p className={clsx(eyebrow, "text-[22px]")}>{OPENINGS_HERO.eyebrow}</p>
        <h1
          id="openings-heading"
          className="mx-auto mt-5 font-landing-display text-[2.5rem] leading-[1.05] font-bold tracking-[-0.02em] whitespace-pre-line text-ink sm:text-[3.25rem] lg:text-[4rem]"
        >
          {OPENINGS_HERO.heading}
        </h1>
        <p className="mx-auto mt-6 max-w-[460px] font-landing-body text-lg leading-7 text-grey-600">
          {OPENINGS_HERO.subtitle}
        </p>
        <Link
          to="/openings"
          search={(prev) => prev}
          hash={OPENINGS_LIST.anchor}
          hashScrollIntoView={hashScrollOptions()}
          className={landingButtonStyles({ variant: "secondary", size: "lg", className: "mt-10" })}
        >
          {OPENINGS_HERO.cta}
        </Link>
      </div>
    </section>
  );
}
