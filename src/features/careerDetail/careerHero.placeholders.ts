import type { TrackIconKey } from "@/features/skillCheck/skillCheck.types";
import type { Career } from "@/types/career.types";

export interface HeroStats {
  /** Roadmap steps ("Topics" in the design). */
  topics: number;
  /** Linked resources ("Projects" in the design). */
  projects: number;
  /** Their own self-reported progress, or null when they haven't saved this career. */
  progress: number | null;
}

/** The career's real counts, and the person's progress when they have saved it. */
export function getHeroStats(career: Career, progressPercent: number | null): HeroStats {
  return {
    topics: career.roadmapStepCount ?? 0,
    projects: career.resourceCount ?? 0,
    progress: progressPercent,
  };
}

export const HERO_TINTS: Partial<Record<TrackIconKey, string>> = {
  "backend-developer": "#E6FAF0",
  "frontend-developer": "#F5F3FF",
  "ux-designer": "#FDF2F8",
  "data-analyst": "#FFF7ED",
};
