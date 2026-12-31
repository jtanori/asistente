import type { Metadata } from "next";
import { MarketingContactPage } from "@/components/marketing/contact-page";
import {
  getContactPageContent,
  type ContactPageContent,
} from "@/lib/marketing-contact-content";
import { buildContactMetadata } from "@/lib/marketing-seo";

const content = getContactPageContent("es");

export const metadata: Metadata = buildContactMetadata({
  locale: content.locale,
  title: content.meta.title,
  description: content.meta.description,
});

export default function ContactPage() {
  return <MarketingContactPage content={content as ContactPageContent} />;
}
