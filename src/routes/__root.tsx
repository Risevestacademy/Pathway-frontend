import { createRootRoute, Link } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import * as Sentry from "@sentry/react";
import { isAxiosError } from "axios";
import { useEffect } from "react";
import RootLayout from "../RootLayout";
import AppShell from "../components/AppShell";
import ErrorFallback from "../components/ErrorFallback";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

function NotFound() {
  usePageTitle("Page not found");
  return (
    <main id="main-content" className="p-6 flex flex-col items-center justify-center flex-1">
      <h1 className="font-display text-2xl font-bold">Page not found</h1>
      <p className="mt-2">The page you requested does not exist.</p>
      <Link to="/" className="mt-4 inline-block underline">
        Return home
      </Link>
    </main>
  );
}

const RouteError = ({ error, reset }: ErrorComponentProps) => {
  useEffect(() => {
    if (!isAxiosError(error)) {
      Sentry.captureException(error);
    }
  }, [error]);

  return (
    <AppShell>
      <ErrorFallback resetError={reset} />
    </AppShell>
  );
};

export const Route = createRootRoute({
  component: RootLayout,
  errorComponent: RouteError,
  notFoundComponent: NotFound,
});
