import type { Metadata } from "next";
import { MarketingLandingPage } from "@/components/marketing/landing-page";
import { getDemoWhatsAppNumber } from "@/lib/marketing-demo";

// The public demo WhatsApp number is read per request so the same immutable
// dashboard build can be configured per environment (Railway/CI/local).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wasistant — Recepcionista bilingüe de WhatsApp para negocios",
  description:
    "Wasistant responde dudas con la información real de tu negocio y registra solicitudes para que tu equipo confirme. Atención en español e inglés por WhatsApp.",
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
};

export default function LandingRoutePage() {
  return (
    <MarketingLandingPage demoWhatsAppNumber={getDemoWhatsAppNumber()} />
  );
}
