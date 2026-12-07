import { createFileRoute } from "@tanstack/react-router";
import OpeningsPage from "@/features/openings/components/OpeningsPage";
import { openingsSearchSchema } from "@/features/openings/openings.search";

// Public: the listings API needs no sign-in. Signed-in users still have /opportunities in the app.
export const Route = createFileRoute("/openings/")({
  staticData: { shellVariant: "none" },
  validateSearch: openingsSearchSchema,
  component: OpeningsPage,
});
