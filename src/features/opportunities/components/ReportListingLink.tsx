import { ReportIssueLink } from "@/features/feedback/components/ReportIssueLink";
import type { Opportunity } from "../opportunities.type";

/**
 * "Report a problem" for one listing (PRD FR-12): out of date, wrong or broken.
 * The backend has no opportunity target yet (backend request R-08), so it files as
 * general feedback that names the listing and its link.
 */
export function ReportListingLink({ opportunity }: { opportunity: Opportunity }) {
  return (
    <ReportIssueLink
      section="GENERAL"
      subject="this listing"
      about={`Opportunity: ${opportunity.title}, ${opportunity.organisation} (${opportunity.applyUrl})`}
    />
  );
}
