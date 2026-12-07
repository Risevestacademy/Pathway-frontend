import { createFileRoute } from "@tanstack/react-router";
import { NewOpportunityPage } from "../../../../features/admin/components/OpportunityEditorPage";

export const Route = createFileRoute("/_protected/admin/opportunities/new")({
  component: NewOpportunityPage,
});
