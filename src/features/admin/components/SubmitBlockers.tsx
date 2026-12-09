import { Button } from "../../../components/ui/Button";
import type { DiffNotice } from "../adminSessions.types";
import { noticeText } from "../noticeText";
import { Banner } from "./Banner";

/** Why the changes weren't submitted, with a way to take back a blocked delete. */
export function SubmitBlockers({
  blockers,
  canKeep,
  onKeep,
}: {
  blockers: DiffNotice[];
  canKeep: (entityId: string) => boolean;
  onKeep: (entityId: string) => void;
}) {
  if (blockers.length === 0) return null;
  return (
    <Banner tone="danger" title="Saved, but not submitted">
      {blockers.map((blocker, i) => (
        <span key={i} className="mt-2 flex flex-wrap items-center gap-3">
          <span>
            {blocker.entityTitle ? `${blocker.entityTitle}: ` : ""}
            {noticeText(blocker)}
          </span>
          {blocker.entityId && canKeep(blocker.entityId) && (
            <Button isPrimary={false} onClick={() => onKeep(blocker.entityId!)}>
              Keep {blocker.entityTitle ?? "it"}
            </Button>
          )}
        </span>
      ))}
    </Banner>
  );
}
