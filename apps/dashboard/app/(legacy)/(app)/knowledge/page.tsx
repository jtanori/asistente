import { redirect } from "next/navigation";

export default function LegacyKnowledgePage() {
  redirect("/asistente?tab=conocimiento");
}
