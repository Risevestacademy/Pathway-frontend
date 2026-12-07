import { createFileRoute } from "@tanstack/react-router";
import OpeningPage from "@/features/openings/components/OpeningPage";

export const Route = createFileRoute("/openings/$openingId")({
  staticData: { shellVariant: "none" },
  component: OpeningPage,
});
