import type {
  MarketingIndustrySlug,
  MarketingLocale,
} from "@/lib/marketing-routes";

export type MarketingIconName =
  | "clock"
  | "book"
  | "users"
  | "briefcase"
  | "shield"
  | "message"
  | "sparkles";

export type MarketingNavItem = {
  label: string;
  href: string;
};

export type MarketingBenefitItem = {
  icon: MarketingIconName;
  title: string;
  body: string;
};

export type MarketingShowcaseBand = {
  index: string;
  label: string;
  title: string;
  body: string;
  bullets: string[];
  panelTitle: string;
  panelItems: Array<{ label: string; value: string }>;
};

export type MarketingStep = {
  number: string;
  title: string;
  body: string;
};

export type MarketingTrustRule = {
  title: string;
  detail: string;
  tone?: "default" | "accent";
};

export type MarketingFaqItem = {
  question: string;
  answer: string;
};

export type ConversationMessage = {
  from: "customer" | "assistant";
  text: string;
  meta?: string;
};

export type ConversationDemoContent = {
  badge: string;
  title: string;
  description: string;
  accountName: string;
  roleLabel: string;
  messages: ConversationMessage[];
  status?: string;
  disclaimer: string;
  ctaLabel?: string;
  fallbackText?: string;
};

export type HeroPreviewContent = {
  accountName: string;
  roleLabel: string;
  messages: ConversationMessage[];
  status?: string;
};

export type IndustryPageContent = {
  slug: MarketingIndustrySlug;
  locale: MarketingLocale;
  meta: {
    title: string;
    description: string;
  };
  hero: {
    badge: string;
    title: string;
    description: string;
    primaryLabel: string;
    secondaryLabel: string;
    audienceNote: string;
    image: { src: string; alt: string };
    preview: HeroPreviewContent;
  };
  benefits: {
    title: string;
    intro: string;
    items: MarketingBenefitItem[];
  };
  showcase: {
    eyebrow: string;
    title: string;
    bands: MarketingShowcaseBand[];
  };
  demo: ConversationDemoContent;
  howItWorks: {
    eyebrow: string;
    title: string;
    steps: MarketingStep[];
  };
  trust: {
    eyebrow: string;
    title: string;
    points: string[];
    rulesTitle: string;
    rules: MarketingTrustRule[];
    exampleTitle: string;
    exampleCustomer: string;
    exampleReply: string;
  };
  faq: {
    eyebrow: string;
    title: string;
    intro: string;
    items: MarketingFaqItem[];
  };
  finalCta: {
    title: string;
    body: string;
    primaryLabel: string;
    secondaryLabel: string;
  };
  footer: {
    description: string;
  };
};

export type MarketingChrome = {
  navLabel: string;
  nav: MarketingNavItem[];
  loginLabel: string;
  ctaLabel: string;
  languageSwitch: { href: string; label: string; lang: string };
  footerNavLabel: string;
  footerNav: MarketingNavItem[];
  legalNav: MarketingNavItem[];
  contactLabel: string;
  footerTagline: string;
};
