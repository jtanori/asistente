import { Suspense } from "react";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { OnboardingLoadingBlock } from "@/components/onboarding/onboarding-ui";

export default function OnboardingPage() {
  return (
    <Suspense fallback={<OnboardingLoadingBlock />}>
      <OnboardingWizard />
    </Suspense>
  );
}
