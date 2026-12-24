import { Suspense } from "react";
import { OnboardingWizard } from "@/components/assistant/onboarding-wizard";

export default function AssistantOnboardingPage() {
  return (
    <Suspense fallback={<p className="loading">Cargando puesta en marcha…</p>}>
      <OnboardingWizard />
    </Suspense>
  );
}
