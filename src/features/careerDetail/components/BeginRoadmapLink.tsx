import { ArrowRightRegular } from "@mingcute/react/core-regular";
import { useCareerProgress } from "../../progress/hooks/useCareerProgress";
import { SkillLink } from "../../skillCheck/components/SkillButton";

const arrow = <ArrowRightRegular aria-hidden className="size-5" />;

/**
 * Opens this career's own pathway overview. The label offers to continue when
 * it is already their active pathway, and to begin otherwise.
 */
export function BeginRoadmapLink({
  careerId,
  hasRoadmap,
}: {
  careerId: string;
  hasRoadmap: boolean;
}) {
  const { progress } = useCareerProgress(careerId);

  if (!hasRoadmap) {
    return <p className="text-base leading-5 text-grey-600">Roadmap coming soon</p>;
  }

  return (
    <SkillLink className="w-fit" to="/my-pathway/$careerId/overview" params={{ careerId }}>
      {progress.kind === "active" ? "Continue roadmap" : "Begin roadmap"}
      {arrow}
    </SkillLink>
  );
}
