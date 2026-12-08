import { useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import clsx from "clsx";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { useSavedCareers, useSetCareerSaved } from "../hooks/useSavedCareers";

/** A heart that saves a career or removes it. Signed-out visitors are sent to sign in. */
export function SaveCareerButton({
  careerId,
  title,
  className,
}: {
  careerId: string;
  title: string;
  className?: string;
}) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { query, signedOut } = useSavedCareers();
  const setSaved = useSetCareerSaved(careerId);
  const [confirming, setConfirming] = useState(false);

  const entry = query.data?.find((career) => career.id === careerId);
  // While a change is on its way, show where it is heading.
  const saved = setSaved.isPending ? setSaved.variables : Boolean(entry);

  const toggle = () => {
    if (signedOut) {
      void navigate({ to: "/login", search: { redirect: pathname } });
    } else if (saved && entry?.isActivePathway) {
      setConfirming(true);
    } else {
      setSaved.mutate(!saved);
    }
  };

  return (
    <div className={clsx("flex flex-col items-end gap-1", className)}>
      <button
        type="button"
        aria-label={`Save ${title}`}
        aria-pressed={saved}
        // Without the list we can't tell whether this one is saved.
        disabled={!signedOut && (!query.data || setSaved.isPending)}
        onClick={toggle}
        className={clsx(
          "focus-ring grid size-10 cursor-pointer place-items-center rounded-full hover:bg-brand-50 disabled:cursor-default disabled:opacity-60",
          saved ? "text-brand-500" : "text-grey-500",
        )}
      >
        <Heart aria-hidden className={clsx("size-6", saved && "fill-current")} />
      </button>
      {setSaved.isError && (
        <p role="alert" className="text-sm text-danger-700">
          Couldn’t update your saves.
        </p>
      )}

      {confirming && (
        <Dialog
          open
          onOpenChange={(open) => !open && setConfirming(false)}
          title={`Remove ${title}?`}
          description="This is your active pathway’s career. It will no longer be in your saved careers."
        >
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              onClick={() => {
                setConfirming(false);
                setSaved.mutate(false);
              }}
            >
              Remove
            </Button>
            <Button isPrimary={false} onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
