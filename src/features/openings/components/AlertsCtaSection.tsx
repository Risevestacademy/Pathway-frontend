import { useId } from "react";
import { container } from "@/features/landing/landing.styles";
import { LandingComingSoonButton } from "@/features/landing/components/LandingButton";
import PromoCard from "@/features/landing/components/PromoCard";
import { ALERTS_CTA } from "../openings.copy";

// There's no alerts endpoint yet, so the field and button show what's coming but take no input.
export default function AlertsCtaSection() {
  const emailId = useId();

  return (
    <section aria-labelledby="alerts-cta-heading" className="pt-[100px]">
      <div className={container}>
        <PromoCard
          headingId="alerts-cta-heading"
          heading={ALERTS_CTA.heading}
          subtitle={ALERTS_CTA.subtitle}
          actions={
            <>
              <label htmlFor={emailId} className="sr-only">
                {ALERTS_CTA.emailLabel}
              </label>
              <input
                id={emailId}
                type="email"
                disabled
                placeholder={ALERTS_CTA.emailLabel}
                className="h-[50px] w-full min-w-0 cursor-not-allowed rounded-[14px] border border-grey-100 bg-white px-5 font-landing-body text-base text-ink placeholder:text-grey-500 sm:w-auto sm:max-w-[320px] sm:flex-1"
              />
              <LandingComingSoonButton>{ALERTS_CTA.action}</LandingComingSoonButton>
            </>
          }
        />
      </div>
    </section>
  );
}
