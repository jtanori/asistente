import { headers } from "next/headers";
import { Suspense } from "react";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { OnboardingLoadingBlock } from "@/components/onboarding/onboarding-ui";
import {
  ONBOARDING_ROOT_HEADER_VALUE,
  ONBOARDING_ROOT_REQUEST_HEADER,
} from "@/lib/onboarding-gate";

export default async function OnboardingPage() {
  const requestHeaders = await headers();
  const rootSurface =
    requestHeaders.get(ONBOARDING_ROOT_REQUEST_HEADER) ===
    ONBOARDING_ROOT_HEADER_VALUE;
  return (
    <Suspense fallback={<OnboardingLoadingBlock />}>
      <OnboardingWizard rootSurface={rootSurface} />
    </Suspense>
  );
}
