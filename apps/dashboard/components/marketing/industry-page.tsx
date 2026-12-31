import {
  buildWhatsAppLink,
  getDemoWhatsAppNumber,
} from "@/lib/marketing-demo";
import { contactPath } from "@/lib/marketing-routes";
import type { IndustryPageContent } from "./content-types";
import { ConversationDemo } from "./conversation-demo";
import {
  getDemoScenario,
  type MarketingDemoScenarioId,
} from "./demo-scenarios";
import { FinalCTA } from "./final-cta";
import { HowItWorks } from "./how-it-works";
import { IndustryBenefits } from "./industry-benefits";
import { IndustryFAQ } from "./industry-faq";
import { IndustryHero } from "./industry-hero";
import { getMarketingChrome } from "./marketing-chrome";
import { ProductShowcase } from "./product-showcase";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { TrustSection } from "./trust-section";

export function IndustryLandingPage({
  content,
  demoWhatsAppNumber = getDemoWhatsAppNumber(),
  inquiryHref = contactPath(content.locale),
  demoScenarioId,
}: {
  content: IndustryPageContent;
  demoWhatsAppNumber?: string | null;
  inquiryHref?: string;
  demoScenarioId?: MarketingDemoScenarioId;
}) {
  const chrome = getMarketingChrome(content.slug, content.locale);
  const scenario = demoScenarioId
    ? getDemoScenario(demoScenarioId, content.locale)
    : null;
  const demoContent = scenario ?? content.demo;
  const demoMessage =
    scenario?.whatsAppMessage ??
    (content.locale === "en"
      ? "Hello, I would like to learn about Wasistant for my business."
      : "Hola, quiero conocer Wasistant para mi negocio.");
  const demoHref = buildWhatsAppLink(demoWhatsAppNumber, demoMessage);

  return (
    <div
      lang={content.locale}
      data-slot="marketing-industry"
      data-industry={content.slug}
      data-locale={content.locale}
      className="min-h-screen bg-background text-foreground antialiased"
    >
      <SiteHeader chrome={chrome} />
      <main>
        <IndustryHero hero={content.hero} />
        <IndustryBenefits
          title={content.benefits.title}
          intro={content.benefits.intro}
          items={content.benefits.items}
        />
        <ProductShowcase showcase={content.showcase} />
        <ConversationDemo content={demoContent} whatsAppHref={demoHref} />
        <HowItWorks
          eyebrow={content.howItWorks.eyebrow}
          title={content.howItWorks.title}
          steps={content.howItWorks.steps}
        />
        <TrustSection trust={content.trust} />
        <IndustryFAQ
          eyebrow={content.faq.eyebrow}
          title={content.faq.title}
          intro={content.faq.intro}
          items={content.faq.items}
        />
        <FinalCTA finalCta={content.finalCta} inquiryHref={inquiryHref} />
      </main>
      <SiteFooter chrome={chrome} contactHref={inquiryHref} />
    </div>
  );
}
