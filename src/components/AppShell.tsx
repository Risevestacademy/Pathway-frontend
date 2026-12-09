import type { ReactNode } from "react";
import clsx from "clsx";
import { Link, useRouterState } from "@tanstack/react-router";

import deskSupplies from "../assets/images/desk-supplies.png";

const logo = "/brand-logo-lavender.svg";
const logoMark = "/favicon.svg";

/**
 * auto → the slim logo rail from `lg`, at every width.
 * wide → the full sidebar with logo and copyright, for the sign-in and onboarding forms.
 * admin → the wide sidebar with the desk artwork, for the content admin’s doors.
 * none → no shell; the route renders its own chrome.
 */
export type AppShellVariant = "auto" | "wide" | "admin" | "none";

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    /** Sign-in and onboarding forms set "wide"; everything else keeps the slim rail. */
    shellVariant?: AppShellVariant;
  }
}

interface AppShellProps {
  children: ReactNode;
  variant?: AppShellVariant;
}

// How the sidebar looks from `lg`.
const shellStyles = {
  wide: {
    aside: "lg:w-sidebar lg:items-start lg:justify-between lg:px-6 lg:pt-10 lg:pb-8",
    fullOnly: "hidden lg:block",
    logo: "",
    mark: "hidden",
  },
  auto: {
    aside: "lg:w-sidebar-slim lg:items-center lg:px-0 lg:pt-10",
    fullOnly: "hidden",
    logo: "lg:hidden",
    mark: "hidden lg:block",
  },
} satisfies Record<Exclude<AppShellVariant, "none" | "admin">, Record<string, string>>;

export default function AppShell({
  children,
  variant = "auto",
}: AppShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (variant === "none") {
    return <>{children}</>;
  }

  const isAuthRoute = pathname === "/login" || pathname === "/signup";
  const styles = shellStyles[variant === "auto" ? "auto" : "wide"];

  return (
    <div
      className={
        isAuthRoute
          ? "h-svh overflow-hidden bg-grey-50 flex justify-center"
          : "min-h-svh bg-grey-50 flex justify-center"
      }
    >
      <div
        className={
          isAuthRoute
            ? "flex h-full w-full max-w-[2560px] flex-col overflow-hidden bg-brand-50 shadow-2xl border-x border-grey-100 lg:flex-row"
            : "flex w-full max-w-[2560px] flex-col bg-brand-50 shadow-2xl border-x border-grey-100 lg:flex-row"
        }
      >
        <aside
          className={clsx(
            "flex h-14 shrink-0 items-center px-page-mobile sm:px-page-tablet",
            "lg:sticky lg:top-0 lg:h-svh lg:flex-col",
            styles.aside,
          )}
        >
          <Link
            to="/"
            aria-label="Pathway home"
            className="relative inline-flex rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-brand-50"
          >
            <img
              className={clsx("h-6.5 w-auto", styles.logo)}
              src={logo}
              alt="Pathway"
            />
            <img
              className={clsx("size-6", styles.mark)}
              src={logoMark}
              alt="Pathway"
            />
          </Link>

          {variant === "admin" && (
            <img
              src={deskSupplies}
              alt=""
              aria-hidden
              draggable={false}
              // max-w-none: the base `img { max-width: 100% }` would otherwise squeeze it.
              className="pointer-events-none absolute bottom-0 left-0 hidden h-[min(819px,85svh)] w-auto max-w-none select-none lg:block"
            />
          )}
          {variant !== "auto" && (
            <p className={clsx("relative text-sm text-grey-600", styles.fullOnly)}>
              ©{new Date().getFullYear()} Pathway
            </p>
          )}
        </aside>

        <div
          className={
            isAuthRoute
              ? "relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-hidden rounded-t-2xl bg-surface lg:mt-shell-inset lg:mr-shell-inset lg:h-[calc(100%-var(--spacing-shell-inset))] lg:rounded-tr-md border border-grey-50 shadow-panel"
              : "relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-clip rounded-t-2xl bg-surface lg:mt-shell-inset lg:mr-shell-inset lg:rounded-tr-md border border-grey-50 shadow-panel"
          }
        >
          {children}
        </div>
      </div>
    </div>
  );
}
