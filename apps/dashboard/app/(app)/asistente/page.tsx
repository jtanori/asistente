import { Suspense } from "react";
import { AssistantScreen } from "@/components/assistant/assistant-screen";
import { LoadingState } from "@/components/ui";

export default function AssistantPage() {
  return (
    <Suspense fallback={<LoadingState label="Cargando asistente…" variant="block" />}>
      <AssistantScreen />
    </Suspense>
  );
}
