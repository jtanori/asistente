import { LegalEditor } from "@/components/settings/legal-editor";
import { loadSeedLegalContent } from "@/lib/legal-docs";

export const dynamic = "force-dynamic";

export default function LegalSettingsPage() {
  const seed = loadSeedLegalContent();
  return <LegalEditor seedContent={seed} />;
}
