import { Suspense } from "react";
import { OnboardingWizard } from "@/components/assistant/onboarding-wizard";
import { LoadingState } from "@/components/ui";

export default function AssistantOnboardingPage() {
  return (
    <Suspense fallback={<LoadingState variant="block" />}>
      <OnboardingWizard />
    </Suspense>
  );
}
