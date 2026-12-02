import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";

// Pages that load their data after rendering show the heading a moment later.
const WAIT_FOR_HEADING_MS = 4000;

function focusQuietly(element: HTMLElement) {
  // Headings and <main> aren't focusable by default; -1 lets script focus them
  // without adding a Tab stop. The outline is hidden in index.css.
  if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
}

/**
 * Focus only moves when it was lost (the clicked link is gone) or sits outside
 * the page content, e.g. on a nav link. Focus that's still inside the page, such
 * as on the My Pathway tabs, is left where the user put it.
 */
function focusNeedsMoving(): boolean {
  const active = document.activeElement;
  if (!active || active === document.body || !active.isConnected) return true;
  return !document.querySelector("main")?.contains(active);
}

/** Focuses the new page's <h1>, or <main> until the heading appears. Returns a cleanup. */
export function focusPageStart(): () => void {
  const main = document.querySelector<HTMLElement>("main");
  if (!main) return () => {};

  const heading = main.querySelector<HTMLElement>("h1");
  if (heading) {
    focusQuietly(heading);
    return () => {};
  }

  focusQuietly(main);
  const observer = new MutationObserver(() => {
    const late = main.querySelector<HTMLElement>("h1");
    if (!late) return;
    stop();
    // Only if the user hasn't moved on in the meantime.
    if (document.activeElement === main) focusQuietly(late);
  });
  const timer = window.setTimeout(() => observer.disconnect(), WAIT_FOR_HEADING_MS);
  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
  };
  observer.observe(main, { childList: true, subtree: true });
  return stop;
}

/**
 * After a client-side page change, moves focus to the new page's heading so
 * keyboard and screen-reader users start at the new content and hear where they
 * are. Search-only changes (filters) and the first page load are left alone.
 */
export function useRouteFocus() {
  const router = useRouter();

  useEffect(() => {
    let stop = () => {};
    let frame = 0;
    const unsubscribe = router.subscribe("onResolved", (event) => {
      if (!event.fromLocation || !event.pathChanged) return;
      stop();
      cancelAnimationFrame(frame);
      // Wait for React to paint the new page.
      frame = requestAnimationFrame(() => {
        if (focusNeedsMoving()) stop = focusPageStart();
      });
    });
    return () => {
      unsubscribe();
      stop();
      cancelAnimationFrame(frame);
    };
  }, [router]);
}
