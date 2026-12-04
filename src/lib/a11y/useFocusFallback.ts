import { useLayoutEffect, useRef } from "react";

/** Focuses an element, letting script focus non-controls without adding a Tab stop. */
export function focusElement(element: HTMLElement) {
  if (!element.matches("a[href], button, input, select, textarea, [tabindex]")) {
    element.setAttribute("tabindex", "-1");
  }
  element.focus({ preventScroll: true });
}

/**
 * For a control that removes itself when used, such as "Mark as read" or a chip's
 * remove button: if it has focus when it goes, focus moves to the element
 * `getFallback` picks instead of dropping to the top of the page.
 *
 * `getFallback` is called just before the control leaves the page, with the
 * control itself, so it can look around it (`node.closest("li")`). Nothing moves
 * if the fallback has gone too, e.g. because the whole panel closed.
 *
 * Returns a ref for the control.
 */
export function useFocusFallback<T extends HTMLElement>(
  getFallback: (node: T) => HTMLElement | null | undefined,
) {
  const ref = useRef<T>(null);
  const fallbackRef = useRef(getFallback);

  useLayoutEffect(() => {
    fallbackRef.current = getFallback;
  });

  useLayoutEffect(() => {
    const node = ref.current;
    // Layout-effect cleanups run before React removes the element, so it still
    // has focus here if it had it.
    return () => {
      if (!node || document.activeElement !== node) return;
      const target = fallbackRef.current(node);
      if (!target) return;
      requestAnimationFrame(() => {
        const active = document.activeElement;
        const lost = !active || active === document.body || !active.isConnected;
        if (lost && target.isConnected) focusElement(target);
      });
    };
  }, []);

  return ref;
}
