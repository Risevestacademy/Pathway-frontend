import clsx from "clsx";
import type { ReactNode } from "react";
import LandingFooter from "./LandingFooter";
import LandingNav from "./LandingNav";

export default function PublicPageLayout({
  children,
  bandClassName,
  bandColorClassName = "bg-brand-50",
}: {
  children: ReactNode;
  /** The band's height; no band without it. */
  bandClassName?: string;
  bandColorClassName?: string;
}) {
  return (
    // flow-root stops the nav's top margin collapsing through and exposing the grey body above it.
    <div className="relative flow-root min-h-svh bg-white font-landing-body text-ink antialiased">
      {bandClassName && (
        <div aria-hidden className={clsx("absolute inset-x-0 top-0", bandColorClassName, bandClassName)} />
      )}
      <LandingNav />
      <main id="main-content" className="relative">{children}</main>
      <LandingFooter />
    </div>
  );
}
