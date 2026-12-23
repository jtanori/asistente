import { Suspense } from "react";
import { AssistantScreen } from "@/components/assistant/assistant-screen";

export default function AssistantPage() {
  return (
    <Suspense fallback={<p className="loading">Cargando asistente…</p>}>
      <AssistantScreen />
    </Suspense>
  );
}
