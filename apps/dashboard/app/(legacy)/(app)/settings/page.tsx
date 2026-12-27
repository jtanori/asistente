import { redirect } from "next/navigation";

export default function LegacySettingsPage() {
  redirect("/asistente?tab=configuracion");
}
