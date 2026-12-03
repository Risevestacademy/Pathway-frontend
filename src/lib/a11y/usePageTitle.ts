import { useEffect } from "react";

export const APP_NAME = "Pathway";

/** "Opportunities · Pathway", or just "Pathway" when there's no page title. */
export function formatPageTitle(title?: string | null | false): string {
  return title ? `${title} · ${APP_NAME}` : APP_NAME;
}

// The pages currently asking for a title, newest last. A stack rather than a single
// value so that when one unmounts, the page still showing gets its title back.
const stack: { title: string }[] = [];

function apply() {
  document.title = formatPageTitle(stack.at(-1)?.title);
}

/**
 * Sets the browser tab title for the current page, e.g. `usePageTitle("Settings")`
 * or `usePageTitle(career && `${career.title} roadmap`)`. Call it once per page,
 * from the page's top-level component. Until a title is known (data still
 * loading), and on pages that set none, the tab shows "Pathway".
 */
export function usePageTitle(title: string | null | undefined | false) {
  useEffect(() => {
    if (!title) return;
    const entry = { title };
    stack.push(entry);
    apply();
    return () => {
      stack.splice(stack.indexOf(entry), 1);
      apply();
    };
  }, [title]);
}
