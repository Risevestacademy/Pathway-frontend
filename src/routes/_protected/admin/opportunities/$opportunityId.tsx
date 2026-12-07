import { createFileRoute } from "@tanstack/react-router";
import { OpportunityEditorPage } from "../../../../features/admin/components/OpportunityEditorPage";

export const Route = createFileRoute("/_protected/admin/opportunities/$opportunityId")({
  validateSearch: (search: Record<string, unknown>): { created?: boolean } => ({
    created: search.created === true || search.created === "true" ? true : undefined,
  }),
  component: RouteComponent,
});

function RouteComponent() {
  const { opportunityId } = Route.useParams();
  const { created } = Route.useSearch();
  return <OpportunityEditorPage opportunityId={opportunityId} created={created} />;
}
