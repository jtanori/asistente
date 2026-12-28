import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RootDocument } from "@/components/root-document";
import "../acme.css";
import "../globals.css";

export const metadata: Metadata = {
  title: "Wasistant",
  description: "Asistente de WhatsApp para negocios.",
};

export default function LegacyRootLayout({ children }: { children: ReactNode }) {
  return <RootDocument>{children}</RootDocument>;
}
