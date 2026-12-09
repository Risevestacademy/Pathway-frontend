import { createFileRoute, useNavigate } from "@tanstack/react-router";
import LevelSelect from "../../../features/catalog/components/LevelSelect";
import { useSession } from "../../../lib/stores/session";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { onboardingOptionsQuery } from "../../../features/catalog/hooks/useOnboardingOptions";
import { usePageTitle } from "@/lib/a11y/usePageTitle";
import { toApiLevel } from "../../../features/catalog/catalog.types";
import { useSaveOnboardingAnswers } from "../../../features/catalog/hooks/useSaveOnboardingAnswers";


export const Route = createFileRoute("/careers/onboarding/")({
  staticData: { shellVariant: "wide" },
  component: OnboardingIndex,
});

function OnboardingIndex() {
  usePageTitle("Your career stage");
  const navigate = useNavigate();
  const { level } = useSession();
  const answers = useSaveOnboardingAnswers();

  const queryClient = useQueryClient();
  useEffect(() => {
    void queryClient.prefetchQuery(onboardingOptionsQuery);
  }, [queryClient]);

  const handleContinue = async () => {
    if (!level) return;
    try {
      await answers.save({ careerStage: toApiLevel(level) });
    } catch {
      return;
    }
    navigate({ to: "/careers/onboarding/about" });
  };

  return (
    <LevelSelect
      onContinue={() => void handleContinue()}
      signedIn={answers.signedIn}
      saving={answers.isPending}
      saveFailed={answers.isError}
    />
  );
}