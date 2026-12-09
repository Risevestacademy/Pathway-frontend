import { useState, useSyncExternalStore, type ReactNode } from "react";
import { LinkButton } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";

/** Phones, upright or on their side. Tablets and up are fine. */
const PHONE = "(max-width: 767px), (max-height: 500px) and (pointer: coarse)";

const media = () => (typeof window.matchMedia === "function" ? window.matchMedia(PHONE) : null);

function subscribe(onChange: () => void) {
  const query = media();
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

/**
 * Keeps a page off phones. Once opened it is only hidden if the window shrinks,
 * so resizing or zooming doesn't throw away unsaved edits.
 */
export function DesktopOnly({ children }: { children: ReactNode }) {
  const small = useSyncExternalStore(subscribe, () => media()?.matches ?? false);
  const [opened, setOpened] = useState(!small);
  if (!small && !opened) setOpened(true);

  return (
    <>
      {small && (
        <main id="main-content" className="flex flex-1 flex-col items-center justify-center p-6">
          <StateMessage
            kind="empty"
            title="Admin needs a larger screen"
            body="Open this page on a laptop, desktop or tablet."
            action={<LinkButton to="/">Go to Pathway</LinkButton>}
          />
        </main>
      )}
      {opened && (
        <div hidden={small} className={small ? undefined : "flex flex-1 flex-col"}>
          {children}
        </div>
      )}
    </>
  );
}
