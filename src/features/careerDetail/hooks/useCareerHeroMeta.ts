import type { Career } from "@/types/career.types";
import { hasTrackIcon } from "@/components/trackIcons";
import { careerIconKey } from "@/features/explore/explore.utils";
import { useActiveCareerId } from "@/features/skillCheck/hooks/useSkillCheck";
import type { TrackIconKey } from "@/features/skillCheck/skillCheck.types";
import { useCareerProgress } from "@/features/progress/hooks/useCareerProgress";
import type { CareerProgress } from "@/features/progress/progress.types";
import { HERO_TINTS, getHeroStats } from "../careerHero.placeholders";

/** Their self-reported percentage for this career, or null when they haven't saved it. */
function progressPercent(progress: CareerProgress): number | null {
  if (progress.kind === "active") return progress.progress.percentage;
  if (progress.kind === "inactive") return progress.counts.percentage;
  return null;
}

export function useCareerHeroMeta(career: Career) {
  const key = career.slug ? careerIconKey(career.slug) : null;
  const activeId = useActiveCareerId();
  const { progress } = useCareerProgress(career.id);
  const icon: TrackIconKey | null = key && hasTrackIcon(key) ? key : null;
  return {
    icon,
    tint: icon ? HERO_TINTS[icon] : undefined,
    isActive: activeId === career.id,
    forStudents: career.levels.includes("university-student"),
    stats: getHeroStats(career, progressPercent(progress)),
  };
}
