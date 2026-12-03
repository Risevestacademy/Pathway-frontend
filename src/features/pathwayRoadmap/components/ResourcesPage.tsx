import { Button } from "../../../components/ui/Button";
import { Skeleton } from "../../../components/ui/Skeleton";
import { StateMessage } from "../../../components/ui/StateMessage";
import { usePathwayStages } from "../../stageQuiz/usePathwayStages";
import { BackLinkTo } from "../../skillCheck/components/BackLink";
import { usePathwayResources } from "../hooks/usePathwayResources";
import { ResourcesScreen } from "./ResourcesScreen";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

/** A career's pathway resources, with their own loading, error and empty states. */
export function ResourcesPage({
  careerId,
  openStepId,
  openStageId,
}: {
  careerId: string;
  openStepId?: string;
  openStageId?: string;
}) {
  usePageTitle("Resources · My Pathway");
  const { state, retry } = usePathwayResources(careerId);
  const {
    stages,
    failed: stagesFailed,
    loading: stagesLoading,
    retry: retryStages,
  } = usePathwayStages(careerId);

  if (state.kind === "ready" && !stagesLoading) {
    return (
      <ResourcesScreen
        careerId={careerId}
        careerTitle={state.careerTitle}
        stepCount={state.stepCount}
        groups={state.groups}
        statuses={state.statuses}
        progress={state.progress}
        stages={stages}
        stagesFailed={stagesFailed}
        onRetryStages={retryStages}
        openStepId={openStepId}
        openStageId={openStageId}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <BackLinkTo to="/my-pathway" label="Back" />
      {(state.kind === "loading" || state.kind === "ready") && (
        <div role="status" className="flex flex-col gap-6">
          <span className="sr-only">Loading the resources</span>
          <Skeleton className="h-56 rounded-3xl" />
          <Skeleton className="h-96 rounded-3xl" />
        </div>
      )}
      {state.kind === "error" && (
        <StateMessage
          kind="error"
          title="We couldn’t load these resources"
          body="Your progress is safe. Check your connection and try again."
          action={
            <Button isPrimary={false} onClick={retry}>
              Try again
            </Button>
          }
        />
      )}
      {state.kind === "unavailable" && (
        <StateMessage
          kind="empty"
          title="Roadmap coming soon"
          body="We’re still putting together the roadmap for this career."
        />
      )}
    </div>
  );
}
