import { createFileRoute } from "@tanstack/react-router";
import { OpportunitiesPage } from "../../../../features/admin/components/OpportunitiesPage";

export const Route = createFileRoute("/_protected/admin/opportunities/")({
  component: OpportunitiesPage,
});
