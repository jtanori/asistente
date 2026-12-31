import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RootDocument } from "@/components/root-document";
import "../acme.css";

export const metadata: Metadata = {
  title: "Wasistant",
  description: "WhatsApp assistant for businesses.",
};

export default function MarketingEnRootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <RootDocument lang="en" withI18n={false}>
      {children}
    </RootDocument>
  );
}
