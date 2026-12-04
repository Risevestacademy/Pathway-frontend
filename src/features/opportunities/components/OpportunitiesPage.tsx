import OpportunitiesFrame from "./OpportunitiesFrame";
import OpportunitiesHero from "./OpportunitiesHero";
import SubNav from "./SubNav";
import Opportunities from "./Opportunities";
import { useState } from "react";
import { useOpportunities } from "../hooks/useOpportunities";
import OpportunitiesSkeleton from "./OpportunitySkeleton";
import type { OpportunityType } from "../opportunities.type";
import { OpportunitiesUnknownError } from "./ErrorComponents";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

const TYPES: ("ALL" | "SAVED" | OpportunityType)[] = [
  "ALL",
  "SAVED",
  "INTERNSHIP",
  "JOB",
  "FELLOWSHIP",
  "HACKATHON",
  "SCHOLARSHIP",
  "PROGRAMME",
];

export default function OpportunitiesPage() {
  usePageTitle("Opportunities");
  const [activeType, setActiveType] = useState<
    "ALL" | "SAVED" | OpportunityType
  >("ALL");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [searching, setSearching] = useState<boolean>(false);
  const {
    data: opportunities,
    isPending,
    isError,
    isPlaceholderData,
  } = useOpportunities({
    ...(!searching &&
      activeType !== "ALL" &&
      activeType !== "SAVED" && { type: activeType }),
    ...(!searching && activeType === "SAVED" && { saved: true }),
    ...(searching && debouncedSearch.trim() && { search: debouncedSearch }),
  });

  if (isError) {
    return <OpportunitiesUnknownError />;
  }

  return (
    <OpportunitiesFrame>
      <OpportunitiesHero
        setSearching={setSearching}
        setDebouncedSearch={setDebouncedSearch}
      />
      <SubNav
        setSearching={setSearching}
        searching={searching}
        types={TYPES}
        active={activeType}
        setActive={setActiveType}
      />

      {isPending ? (
        <OpportunitiesSkeleton />
      ) : (
        <Opportunities
          opportunities={opportunities}
          isPlaceholderData={isPlaceholderData}
          isSaved={activeType === "SAVED"}
          setActive={setActiveType}
        />
      )}
    </OpportunitiesFrame>
  );
}
