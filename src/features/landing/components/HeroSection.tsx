import clsx from "clsx";
import type { CSSProperties } from "react";
import { HERO } from "../landing.copy";
import { container } from "../landing.styles";
import { LandingLinkButton } from "./LandingButton";
import briefcaseIcon from "@/assets/landing/hero-icon-briefcase.svg";
import sendIcon from "@/assets/landing/hero-icon-send.svg";
import cloudBack from "@/assets/landing/hero-cloud-back.webp";
import cloudFront from "@/assets/landing/hero-cloud-front.webp";
import card1 from "@/assets/landing/hero-card-1.webp";
import card2 from "@/assets/landing/hero-card-2.webp";
import card3 from "@/assets/landing/hero-card-3.webp";

// Export px on the 1440 x 470 stage, scaled with cqw.
const STAGE_WIDTH = 1440;
const STAGE_HEIGHT = 470;
const cqw = (px: number) => `${((px / STAGE_WIDTH) * 100).toFixed(3)}cqw`;

const CARDS = [
  { src: card3, width: 695, left: 285, top: 42, delay: "0ms" },
  { src: card2, width: 787, left: 326, top: 14, delay: "110ms" },
  { src: card1, width: 876, left: 340, top: 115, delay: "220ms" },
] as const;

const rise = "animate-landing-fade-up motion-reduce:animate-none";

export default function HeroSection() {
  return (
    <section
      aria-labelledby="landing-hero-heading"
      className="relative overflow-hidden bg-white pt-20 lg:pt-[114px] laptop:pt-[88px]"
    >
      <div className={clsx(container, "relative z-10 text-center")}>
        <h1
          id="landing-hero-heading"
          className={clsx(
            rise,
            "mx-auto font-landing-display text-[2.75rem] leading-[1.05] font-bold tracking-[-0.02em] text-ink sm:text-[3.5rem] lg:text-[4rem] laptop:text-[3rem]",
          )}
        >
          {/* An explicit break, not a ch-based max width, which wrapped differently depending on whether
              the web font had loaded. On narrow screens the second line splits between its two halves. */}
          <span className="block">{HERO.headingLead}</span>{" "}
          <span className="block">
            <span className="whitespace-nowrap">
              {HERO.headingStart}{" "}
              <img src={briefcaseIcon} alt="" aria-hidden className="inline-block size-[0.94em] align-[-0.12em]" />
            </span>{" "}
            <span className="whitespace-nowrap">
              {HERO.headingEnd}{" "}
              <img src={sendIcon} alt="" aria-hidden className="inline-block size-[0.94em] align-[-0.12em]" />
            </span>
          </span>
        </h1>
        <p
          className={clsx(
            rise,
            "mx-auto mt-6 max-w-[430px] font-landing-body text-lg leading-7 text-ink-subtle [animation-delay:80ms] laptop:mt-4",
          )}
        >
          {HERO.subtitle}
        </p>
        <div className={clsx(rise, "mt-10 flex flex-wrap items-center justify-center gap-3 [animation-delay:160ms] laptop:mt-6")}>
          <LandingLinkButton to="/explore" variant="secondary">
            {HERO.explore}
          </LandingLinkButton>
          <LandingLinkButton to="/signup">{HERO.getStarted}</LandingLinkButton>
        </div>
      </div>

      {/* Below 900px the stage crops from the centre instead of shrinking. */}
      <div aria-hidden className="relative mt-8 w-full overflow-hidden lg:mt-10 laptop:mt-6">
        <div
          className="relative left-1/2 w-[max(100%,900px)] -translate-x-1/2 [container-type:inline-size] laptop:w-[max(900px,min(100%,calc((100svh-360px)*3.064)))]"
        >
          <div className="relative" style={{ height: cqw(STAGE_HEIGHT) }}>
            <img
              src={cloudBack}
              alt=""
              draggable={false}
              className="absolute bottom-0 left-0 w-full max-w-none select-none"
            />
            {CARDS.map((card) => (
              <img
                key={card.src}
                src={card.src}
                alt=""
                draggable={false}
                style={
                  {
                    width: cqw(card.width),
                    left: cqw(card.left),
                    top: cqw(card.top),
                    animationDelay: card.delay,
                  } as CSSProperties
                }
                className="absolute max-w-none select-none animate-landing-card-rise motion-reduce:animate-none"
              />
            ))}
            <img
              src={cloudFront}
              alt=""
              draggable={false}
              className="absolute bottom-0 left-0 w-full max-w-none select-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
