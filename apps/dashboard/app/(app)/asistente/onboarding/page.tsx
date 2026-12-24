import { Suspense } from "react";
import { OnboardingWizard } from "@/components/assistant/onboarding-wizard";
import { LoadingState } from "@/components/ui";

export default function AssistantOnboardingPage() {
  return (
    <Suspense fallback={<LoadingState label="Cargando puesta en marcha…" variant="block" />}>
      <OnboardingWizard />
    </Suspense>
  );
}
