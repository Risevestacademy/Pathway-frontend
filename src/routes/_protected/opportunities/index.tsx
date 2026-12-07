import { createFileRoute } from "@tanstack/react-router";
import OpportunitiesPage from "@/features/opportunities/components/OpportunitiesPage";
import { z } from "zod/mini";
import { OpportunityTypeConst } from "@/features/opportunities/opportunities.type";

export const Route = createFileRoute("/_protected/opportunities/")({
  validateSearch: z.object({
    t: z.catch(
      z.optional(z.enum(["ALL", "SAVED", ...OpportunityTypeConst])),
      "ALL",
    ),
  }),
  component: () => <OpportunitiesPage />,
});
