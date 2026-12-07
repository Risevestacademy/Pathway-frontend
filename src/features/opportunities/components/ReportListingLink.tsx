import { ReportIssueLink } from "@/features/feedback/components/ReportIssueLink";
import type { Opportunity } from "../opportunities.type";

/**
 * "Report a problem" for one listing (PRD FR-12): out of date, wrong or broken.
 * Filed against the listing itself, so reviewers can find every report about it.
 */
export function ReportListingLink({ opportunity }: { opportunity: Opportunity }) {
  return (
    <ReportIssueLink
      section="GENERAL"
      item={{ type: "OPPORTUNITY", id: opportunity.id }}
      subject="this listing"
      about={`Opportunity: ${opportunity.title}, ${opportunity.organisation} (${opportunity.applyUrl})`}
    />
  );
}
