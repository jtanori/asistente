import { Suspense } from "react";
import { AssistantScreen } from "@/components/assistant/assistant-screen";
import { Skeleton } from "@/components/acme/skeleton";

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <Skeleton className="h-8 w-48" />
        </div>
      }
    >
      <AssistantScreen />
    </Suspense>
  );
}
