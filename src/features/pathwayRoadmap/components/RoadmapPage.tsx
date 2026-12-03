import { usePathwayCards } from "../hooks/usePathwayCards";
import { RoadmapScreen } from "./RoadmapScreen";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

/** My Pathway's Roadmap tab, with the person's own pathways loaded in. */
export function RoadmapPage() {
  usePageTitle("My Pathway");
  const { state, retry } = usePathwayCards();
  return <RoadmapScreen state={state} onRetry={retry} />;
}
