import clsx from "clsx";
import { useEffect, useId, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowRightRegular, CloseRegular, MenuRegular } from "@mingcute/react/core-regular";
import { COMING_SOON, NAV_CTA, NAV_LINKS, type NavLink } from "../landing.copy";
import { hashScrollOptions } from "../landing.utils";
import { LandingLinkButton } from "./LandingButton";
import logo from "@/assets/landing/logo-nav.svg";
import {
  selectIsAuthenticated,
  selectIsRestoringSession,
  useAuthStore,
} from "@/lib/stores/authStore";

const linkBase =
  "font-landing-body text-base font-medium leading-none transition-colors duration-150 motion-reduce:transition-none";

function NavItem({
  link,
  onNavigate,
  className,
  tagClassName,
}: {
  link: NavLink;
  onNavigate?: () => void;
  className?: string;
  /** Where the "Coming soon" pill shows; the desktop row only has room for it from lg. */
  tagClassName?: string;
}) {
  if ("comingSoon" in link) {
    return (
      <span aria-disabled="true" title={COMING_SOON} className={clsx(linkBase, "cursor-not-allowed text-grey-500", className)}>
        {link.label}
        <span className="sr-only"> (coming soon)</span>
        {link.tag && (
          // Tag's info colours, at the smaller size the nav design uses. Hidden from screen readers,
          // which already hear "(coming soon)" above, at every width.
          <span
            aria-hidden
            className={clsx(
              "ml-1.5 rounded bg-[#dff0ff] px-1.5 py-1 align-middle text-[0.6875rem] leading-none font-normal whitespace-nowrap text-[#1a5a96]",
              tagClassName ?? "inline-block",
            )}
          >
            {COMING_SOON}
          </span>
        )}
      </span>
    );
  }
  if ("hash" in link) {
    return (
      <Link
        to={link.to}
        hash={link.hash}
        hashScrollIntoView={hashScrollOptions()}
        onClick={onNavigate}
        className={clsx(linkBase, "focus-ring rounded text-grey-500 hover:text-ink", className)}
      >
        {link.label}
      </Link>
    );
  }
  return <PageLink to={link.to} label={link.label} onNavigate={onNavigate} className={className} />;
}

/**
 * The section you're in shows dark, the rest grey. With none (the home page), Explore shows dark,
 * as the home design has it, being the main way in.
 */
function PageLink({
  to,
  label,
  onNavigate,
  className,
}: {
  to: "/explore" | "/openings";
  label: string;
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const inSection = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
  const current = inSection(to);
  // Only the home page has no section of its own; on any other page (e.g. /privacy) nothing is current.
  const highlighted = current || (to === "/explore" && pathname === "/");

  return (
    <Link
      to={to}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      className={clsx(
        linkBase,
        "focus-ring rounded",
        highlighted ? "text-ink hover:text-brand-600" : "text-grey-500 hover:text-ink",
        className,
      )}
    >
      {label}
    </Link>
  );
}

/**
 * "Log in" for visitors; signed-in users get a way back into the app instead.
 * While a reload restores the session it shows a placeholder, so the link
 * doesn't flick from "Log in" to "Open app".
 */
function AccountLink({
  onNavigate,
  className,
  placeholderClassName,
}: {
  onNavigate?: () => void;
  className?: string;
  /** Sizing and visibility for the placeholder, matching the link it stands in for. */
  placeholderClassName?: string;
}) {
  const signedIn = useAuthStore(selectIsAuthenticated);
  const restoringSession = useAuthStore(selectIsRestoringSession);

  if (restoringSession) {
    return (
      <span
        role="status"
        aria-label="Checking your sign-in"
        className={clsx(
          "h-4 w-16 animate-pulse rounded bg-grey-100 motion-reduce:animate-none",
          placeholderClassName,
        )}
      />
    );
  }

  return signedIn ? (
    <Link to="/careers" onClick={onNavigate} className={className}>
      {NAV_CTA.openApp}
    </Link>
  ) : (
    <Link to="/login" search={{ redirect: "/careers" }} onClick={onNavigate} className={className}>
      {NAV_CTA.login}
    </Link>
  );
}

export default function LandingNav() {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  // A disclosure, not a modal: rather than trapping focus, it closes once focus or a tap leaves the nav.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButtonRef.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <header
      ref={headerRef}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      className="sticky top-6 z-40 mt-6 lg:top-10 lg:mt-10"
    >
      <div
        className={clsx(
          "landing-container",
          "rounded-xl border border-[#e7e8e9] bg-white/85",
          "backdrop-blur-md supports-[backdrop-filter]:bg-white/80",
        )}
      >
        {/* Below 360px the logo, Get Started and the menu button only fit with tighter spacing and no arrow. */}
        <div className="flex h-14 items-center justify-between gap-4 pr-2 pl-5 max-[359px]:gap-2 max-[359px]:pl-4">
          <Link to="/" aria-label="Pathway home" className="focus-ring inline-flex shrink-0 rounded">
            <img src={logo} alt="" className="h-5 w-auto max-[359px]:h-[18px]" draggable={false} />
          </Link>

          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-6">
              {NAV_LINKS.map((link) => (
                <li key={link.label}>
                  <NavItem link={link} tagClassName="hidden lg:inline-block" />
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-3 max-[359px]:gap-1 sm:gap-4">
            <AccountLink
              className={clsx(linkBase, "focus-ring hidden rounded text-ink hover:text-brand-600 md:inline")}
              placeholderClassName="hidden md:inline-block"
            />
            <LandingLinkButton to="/signup" size="md" className="max-[359px]:px-3">
              {NAV_CTA.getStarted}
              <ArrowRightRegular aria-hidden size={16} className="max-[359px]:hidden" />
            </LandingLinkButton>
            <button
              ref={menuButtonRef}
              type="button"
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((value) => !value)}
              className="focus-ring grid size-10 cursor-pointer place-items-center rounded-lg text-ink hover:bg-grey-50 md:hidden"
            >
              {open ? <CloseRegular aria-hidden size={22} /> : <MenuRegular aria-hidden size={22} />}
            </button>
          </div>
        </div>

        <nav
          id={menuId}
          aria-label="Main"
          hidden={!open}
          className="border-t border-grey-100 px-5 py-4 md:hidden"
        >
          <ul className="flex flex-col gap-4">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <NavItem link={link} onNavigate={() => setOpen(false)} className="block py-1" />
              </li>
            ))}
            <li>
              <AccountLink
                onNavigate={() => setOpen(false)}
                className={clsx(linkBase, "focus-ring block rounded py-1 text-ink hover:text-brand-600")}
                placeholderClassName="my-1 block"
              />
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
