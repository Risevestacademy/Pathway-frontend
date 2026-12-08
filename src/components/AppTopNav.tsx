import clsx from "clsx";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  BriefcaseRegular,
  Directions2Regular,
  Layout3Regular,
  TelescopeRegular,
} from "@mingcute/react/core-regular";
import type { ComponentType, SVGProps } from "react";
import {
  selectIsAuthenticated,
  selectIsRestoringSession,
  useAuthStore,
} from "../lib/stores/authStore";
import { NavIcon } from "./NavIcon";
import { FeedbackButton } from "../features/feedback/components/FeedbackButton";

import { CareerProgressPill } from "../features/pathwayRoadmap/components/CareerProgressPill";
import { AccountMenu } from "./AccountMenu";
import { XpStreakPill } from "./XpStreakPill";
import { NotificationsBell } from "../features/notifications/components/NotificationsBell";

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

interface NavItem {
  label: string;
  iconName: string;
  fallback: IconComponent;
  to: "/dashboard" | "/careers" | "/my-pathway" | "/opportunities";
  /** The path this item covers, along with everything under it. */
  match: string;
}

const isUnder = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    iconName: "dashboard",
    fallback: Layout3Regular,
    to: "/dashboard",
    match: "/dashboard",
  },
  {
    label: "Explore",
    iconName: "explore",
    fallback: TelescopeRegular,
    to: "/careers",
    match: "/careers",
  },
  {
    label: "My Pathway",
    iconName: "my-pathway",
    fallback: Directions2Regular,
    to: "/my-pathway",
    match: "/my-pathway",
  },
  {
    label: "Opportunities",
    iconName: "opportunities",
    fallback: BriefcaseRegular,
    to: "/opportunities",
    match: "/opportunities",
  },
];

// The career in /my-pathway/{careerId}/…, but not the Skill Check screens under /my-pathway/skill-check.
const careerIdIn = (pathname: string) =>
  /^\/my-pathway\/(?!skill-check(?:\/|$))([^/]+)/.exec(pathname)?.[1] ?? null;

// Icon-only below md (labels stay for screen readers), so the bell and account
// menu still fit from 320px up to where the labels do.
const itemBase =
  "flex h-10 items-center gap-1.5 rounded-lg px-2 py-2 text-base leading-5 font-medium whitespace-nowrap md:pr-3 md:pl-2";

export default function AppTopNav() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const signedIn = useAuthStore(selectIsAuthenticated);
  // Until the session is restored after a reload, don't offer "Sign in".
  const restoringSession = useAuthStore(selectIsRestoringSession);
  // Dashboard is for signed-in people. While the session is still being
  // restored we can't tell yet, so it holds its place as a skeleton instead of
  // popping in (or shifting the other tabs) once the session lands.
  const visibleItems = signedIn || restoringSession
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.to !== "/dashboard");

  const pathwayCareerId = signedIn ? careerIdIn(pathname) : null;

  // Its height is mirrored in BELOW_TOP_NAV (appTopNav.layout.ts) for whatever pins under it.
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b sm:gap-3 border-grey-50 bg-surface px-page-mobile py-4 sm:px-page-tablet lg:px-8 lg:py-8">
      <nav aria-label="Main">
        <ul className="flex items-center gap-2 rounded-[10px] bg-grey-50 p-1">
          {visibleItems.map((item, index) => {
            const isActive = isUnder(pathname, item.match);
            const label = (
              <>
                <NavIcon
                  name={item.iconName}
                  fallback={item.fallback}
                  className={isActive ? "text-white" : "text-grey-500"}
                />
                <span className="sr-only md:not-sr-only">
                  {item.label}
                </span>
              </>
            );

            return (
              <li key={item.label} className="flex items-center gap-2">
                {index > 0 && (
                  <span
                    aria-hidden
                    className="hidden h-7 w-px bg-grey-100 md:block"
                  />
                )}
                {item.to === "/dashboard" && !signedIn ? (
                  <div
                    aria-hidden
                    data-testid="dashboard-tab-skeleton"
                    className="h-10 w-10 animate-pulse rounded-lg bg-grey-100 motion-reduce:animate-none md:w-28"
                  />
                ) : (
                  <Link
                    to={item.to}
                    aria-current={isActive ? "page" : undefined}
                    className={clsx(
                      itemBase,
                      "focus-ring transition-colors duration-200 ease-out motion-reduce:transition-none",
                      isActive
                        ? "bg-grey-900 text-white"
                        : "text-grey-600 hover:bg-grey-100",
                    )}
                  >
                    {label}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {pathwayCareerId && <CareerProgressPill careerId={pathwayCareerId} />}

      <div className="flex shrink-0 items-center gap-2 sm:gap-3 lg:gap-2">
        {restoringSession ? (
          <div
            role="status"
            aria-label="Checking your sign-in"
            className="size-10 shrink-0 animate-pulse rounded-full bg-grey-50 motion-reduce:animate-none"
          />
        ) : signedIn ? (
          <>
            {/* Narrower on pathway pages, which also carry the progress pill. */}
            <XpStreakPill className={pathwayCareerId ? "hidden 2xl:flex" : "hidden lg:flex"} />
            <NotificationsBell />
            <AccountMenu />
          </>
        ) : (
          <>
            <FeedbackButton />
            <Link
              to="/login"
              search={{ redirect: pathname }}
              className="focus-ring rounded-lg border border-b-4 border-grey-100 bg-surface px-4 py-2 text-base leading-5 font-medium whitespace-nowrap text-grey-600 transition-colors duration-200 ease-out hover:bg-grey-50 motion-reduce:transition-none"
            >
              Sign in
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
