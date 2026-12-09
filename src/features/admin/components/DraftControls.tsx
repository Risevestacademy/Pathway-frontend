import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { useDiscardEditSession, useRebaseEditSession } from "../hooks/useEditSessions";
import { Banner } from "./Banner";

/** Throws away the open draft, after asking. */
export function DiscardDraftButton({
  sessionId,
  createdCareer,
  disabled,
  onDiscarded,
}: {
  sessionId: string;
  createdCareer: boolean;
  disabled?: boolean;
  onDiscarded: () => void;
}) {
  const [open, setOpen] = useState(false);
  const discard = useDiscardEditSession();
  const navigate = useNavigate();

  const close = () => {
    discard.reset();
    setOpen(false);
  };

  // Awaited rather than passed to mutate: the page may unmount as the draft goes.
  const confirm = async () => {
    try {
      await discard.mutateAsync(sessionId);
    } catch {
      return; // Shown in the dialog.
    }
    setOpen(false);
    if (createdCareer) await navigate({ to: "/admin/careers" });
    else onDiscarded();
  };

  return (
    <>
      <Button isPrimary={false} disabled={disabled} onClick={() => setOpen(true)}>
        Discard draft
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => !next && close()}
        title="Discard this draft?"
        description={
          createdCareer
            ? "This draft created the career, so discarding it deletes the career too. It can’t be undone."
            : "Your saved and unsaved changes to the details, skills, roadmap, outlook, resources and sources are lost, and the live version stays as it is. It can’t be undone."
        }
      >
        {discard.isError && (
          <p role="alert" className="mt-4 text-sm text-danger-700">
            {discard.error.message}
          </p>
        )}
        <div className="mt-6 flex gap-3">
          <Button
            className="!border-danger-700 !bg-danger-600"
            disabled={discard.isPending}
            onClick={() => void confirm()}
          >
            {discard.isPending ? "Discarding..." : "Discard"}
          </Button>
          <Button isPrimary={false} onClick={close}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </>
  );
}

/** Shown when the live content has moved on from the draft. */
export function StaleDraftBanner({ sessionId }: { sessionId: string }) {
  const rebase = useRebaseEditSession();

  return (
    <Banner
      tone="danger"
      title="The live version has changed since you started this draft"
      actions={
        <Button disabled={rebase.isPending} onClick={() => rebase.mutate(sessionId)}>
          {rebase.isPending ? "Updating..." : "Update to latest version"}
        </Button>
      }
    >
      You can’t submit until you update. Updating doesn’t merge: your draft’s changes would replace
      the newer ones, so check them before you submit.
      {rebase.isError && <span role="alert"> {rebase.error.message}</span>}
    </Banner>
  );
}
