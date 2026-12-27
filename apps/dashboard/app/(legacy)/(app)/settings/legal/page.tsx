import { loadSeedLegalContent } from "@/lib/legal-docs";
import { LegalEditor } from "./legal-editor";

export const dynamic = "force-dynamic";

export default function LegalSettingsPage() {
  const seed = loadSeedLegalContent();
  return <LegalEditor seedContent={seed} />;
}
