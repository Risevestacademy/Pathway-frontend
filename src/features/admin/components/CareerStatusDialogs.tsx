import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { formatDate, type AdminCareerRow } from "../admin.utils";
import { useAdminStore } from "../adminStore";
import { useDeleteCareer } from "../hooks/useDeleteCareer";
import { useApprovedSession, usePublishEditSession } from "../hooks/useEditSessions";
import { useRetireCareer } from "../hooks/useRetireCareer";

interface StatusDialogProps {
  career: AdminCareerRow | null;
  onClose: () => void;
}

function Actions({
  confirmLabel,
  disabled,
  danger,
  onConfirm,
  onClose,
}: {
  confirmLabel: string;
  disabled?: boolean;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <div className="mt-6 flex gap-3">
      <Button
        className={danger ? "!border-danger-700 !bg-danger-600" : undefined}
        disabled={disabled}
        onClick={onConfirm}
      >
        {confirmLabel}
      </Button>
      <Button isPrimary={false} onClick={onClose}>
        Cancel
      </Button>
    </div>
  );
}

export function PublishCareerDialog({ career, onClose }: StatusDialogProps) {
  const approved = useApprovedSession(career?.id);
  const publish = usePublishEditSession();
  const clearStatus = useAdminStore((s) => s.clearStatus);
  const session = approved.data;

  const close = () => {
    publish.reset();
    onClose();
  };

  const confirm = (sessionId: string, careerId: string) =>
    publish.mutate(sessionId, {
      onSuccess: () => {
        // A status once kept in this browser would hide the server's.
        clearStatus(careerId);
        close();
      },
    });

  return (
    <Dialog
      open={career !== null}
      onOpenChange={(open) => !open && close()}
      title={`Publish ${career?.title ?? ""}?`}
      description="This makes the approved changes live. Learners see them straight away."
    >
      {career && (
        <>
          <div className="mt-5 text-ink">
            {approved.isPending ? (
              <p>Checking for approved changes...</p>
            ) : approved.isError ? (
              <p role="alert" className="text-danger-700">
                {approved.error.message}
              </p>
            ) : !session ? (
              <p>No approved changes to publish. Changes must be submitted and approved first.</p>
            ) : session.stale ? (
              <p role="alert" className="text-danger-700">
                The live content has changed since approval, so this can’t be published.
              </p>
            ) : (
              <p>
                Approved by {session.approvedBy ?? "a reviewer"} on{" "}
                {formatDate(session.approvedAt)}.
              </p>
            )}
          </div>
          {publish.isError && (
            <p role="alert" className="mt-4 text-sm text-danger-700">
              {publish.error.message}
            </p>
          )}
          <Actions
            confirmLabel={publish.isPending ? "Publishing..." : "Publish career"}
            disabled={!session || session.stale || publish.isPending}
            onConfirm={() => session && confirm(session.id, career.id)}
            onClose={close}
          />
        </>
      )}
    </Dialog>
  );
}

export function RetireCareerDialog({ career, onClose }: StatusDialogProps) {
  const retire = useRetireCareer();

  const close = () => {
    retire.reset();
    onClose();
  };

  return (
    <Dialog
      open={career !== null}
      onOpenChange={(open) => !open && close()}
      title={`Retire ${career?.title ?? ""}?`}
      description="Learners will no longer be able to select this career. Saved learner progress is kept."
    >
      {career && (
        <>
          {retire.isError && (
            <p role="alert" className="mt-4 text-sm text-danger-700">
              {retire.error.message}
            </p>
          )}
          <Actions
            confirmLabel={retire.isPending ? "Retiring..." : "Retire career"}
            danger
            disabled={retire.isPending}
            onConfirm={() => retire.mutate(career.id, { onSuccess: close })}
            onClose={close}
          />
        </>
      )}
    </Dialog>
  );
}

export function DeleteCareerDialog({
  career,
  onClose,
  onDeleted,
}: StatusDialogProps & { onDeleted?: (career: AdminCareerRow) => void }) {
  const remove = useDeleteCareer();

  const close = () => {
    remove.reset();
    onClose();
  };

  return (
    <Dialog
      open={career !== null}
      onOpenChange={(open) => !open && close()}
      title={`Delete ${career?.title ?? ""}?`}
      description="This permanently deletes the draft with its roadmap, skills, outlook and revisions. It can’t be undone. Only a draft that was never published and hasn’t been saved by anyone can be deleted."
    >
      {career && (
        <>
          {remove.isError && (
            <p role="alert" className="mt-4 text-sm text-danger-700">
              {remove.error.message}
            </p>
          )}
          <Actions
            confirmLabel={remove.isPending ? "Deleting..." : "Delete career"}
            danger
            disabled={remove.isPending}
            onConfirm={() =>
              remove.mutate(career, {
                onSuccess: () => {
                  onDeleted?.(career);
                  close();
                },
              })
            }
            onClose={close}
          />
        </>
      )}
    </Dialog>
  );
}
