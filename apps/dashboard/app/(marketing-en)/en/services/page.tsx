import type { Metadata } from "next";
import { IndustryLandingPage } from "@/components/marketing/industry-page";
import { SERVICES_CONTENT } from "@/components/marketing/industries/services-content";
import { buildIndustryMetadata } from "@/lib/marketing-seo";
import { getDemoWhatsAppNumber } from "@/lib/marketing-demo";

export const dynamic = "force-dynamic";

const content = SERVICES_CONTENT.en;

export const metadata: Metadata = buildIndustryMetadata({
  slug: content.slug,
  locale: content.locale,
  title: content.meta.title,
  description: content.meta.description,
});

export default function ServicesLandingPage() {
  return (
    <IndustryLandingPage
      content={content}
      demoScenarioId="agency"
      demoWhatsAppNumber={getDemoWhatsAppNumber()}
    />
  );
}
