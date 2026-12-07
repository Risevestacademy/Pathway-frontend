import { useQuery } from "@tanstack/react-query";
import { LinkButton } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import { fetchSavedPathways } from "../../../lib/api/progress.api";
import { queryKeys } from "../../../lib/queryKeys";
import { useProgressUserId } from "../../progress/hooks/useCareerProgress";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * What a My Pathway page shows when the career's roadmap can't be read. A career
 * the person saved that has since been retired says so, with the progress they
 * keep (PRD FR-07). Anything else has no roadmap yet.
 */
export function PathwayUnavailable({ careerId }: { careerId: string }) {
  const { userId } = useProgressUserId();
  // The same read as the rest of My Pathway, so it's usually cached already.
  const savedQuery = useQuery({
    queryKey: queryKeys.progress.saved(userId ?? ""),
    queryFn: fetchSavedPathways,
    enabled: userId !== null,
  });
  const saved = savedQuery.data?.find((item) => item.career.id === careerId);

  if (saved?.career.retired) {
    const { completed, total } = saved.progress;
    return (
      <StateMessage
        kind="empty"
        title={`${saved.career.title} has been retired`}
        body={
          <>
            We no longer offer this career, so its roadmap can't be opened and it isn't shown when
            browsing. Your progress is kept: {plural(completed, "step")} of {total} complete.
          </>
        }
        action={
          <LinkButton to="/careers" isPrimary={false}>
            Explore other careers
          </LinkButton>
        }
      />
    );
  }

  return (
    <StateMessage
      kind="empty"
      title="Roadmap coming soon"
      body="We’re still putting together the roadmap for this career."
    />
  );
}
