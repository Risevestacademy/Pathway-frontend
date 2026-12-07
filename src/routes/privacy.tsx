import { createFileRoute } from "@tanstack/react-router";
import PrivacyPage from "@/features/privacy/components/PrivacyPage";

// Public: linked from sign-up and log-in, so it must open without an account.
export const Route = createFileRoute("/privacy")({
  staticData: { shellVariant: "none" },
  component: PrivacyPage,
});
