import type { MouseEvent } from "react";

/**
 * The first Tab stop on every page: jumps keyboard users past the header and nav.
 * Hidden until it's focused. Focuses <main> directly rather than relying on a
 * #hash, which the router would treat as a navigation.
 */
export function SkipLink() {
  const skip = (event: MouseEvent<HTMLAnchorElement>) => {
    const main = document.querySelector<HTMLElement>("main");
    if (!main) return;
    event.preventDefault();
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    main.focus();
  };

  return (
    <a
      href="#main-content"
      onClick={skip}
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-brand-700 focus:shadow-overlay focus:ring-2 focus:ring-brand-500 focus:outline-none"
    >
      Skip to main content
    </a>
  );
}
