import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";

/** What happened, said once, with the one way on. Focus moves to the button. */
export default function DialogOutcome({
  message,
  action,
  onAction,
}: {
  message: string;
  action: string;
  onAction: () => void;
}) {
  const actionsRef = useRef<HTMLDivElement>(null);
  useEffect(() => actionsRef.current?.querySelector("button")?.focus(), []);

  return (
    <div className="flex flex-col gap-6">
      <p role="status" className="text-base leading-5 text-grey-600">
        {message}
      </p>
      <div ref={actionsRef} className="flex gap-3">
        <Button onClick={onAction}>
          {action}
        </Button>
      </div>
    </div>
  );
}
