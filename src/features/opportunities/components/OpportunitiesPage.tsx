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
import { getRouteApi } from "@tanstack/react-router";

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
  const routeApi = getRouteApi("/_protected/opportunities/");
  const tab = routeApi.useSearch({ select: (s) => s.t });
  // const [activeType, setActiveType] = useState<
  //   "ALL" | "SAVED" | OpportunityType
  // >("ALL");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [searching, setSearching] = useState<boolean>(false);
  const {
    data: opportunities,
    isPending,
    isError,
    isPlaceholderData,
  } = useOpportunities({
    ...(!searching && tab !== "ALL" && tab !== "SAVED" && { type: tab }),
    ...(!searching && tab === "SAVED" && { saved: true }),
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
        active={tab || "ALL"}
      />

      {isPending ? (
        <OpportunitiesSkeleton />
      ) : (
        <Opportunities
          opportunities={opportunities}
          isPlaceholderData={isPlaceholderData}
          isSaved={tab === "SAVED"}
        />
      )}
    </OpportunitiesFrame>
  );
}
