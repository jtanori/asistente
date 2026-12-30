import type { Metadata } from "next";
import { OpenSourcePage } from "@/components/open-source/open-source-page";

export const metadata: Metadata = {
  title: "Código abierto — Wasistant",
  description:
    "Proyectos de código abierto de Wasistant: ACME-UI, SecretWeaver y Rust-Admin.",
};

export default function OpenSourceRoutePage() {
  return <OpenSourcePage />;
}
