import { Suspense } from "react";
import { KnowledgeScreen } from "@/components/knowledge/knowledge-screen";
import { Skeleton } from "@/components/acme/skeleton";

export default function KnowledgePage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <Skeleton className="h-8 w-48" />
        </div>
      }
    >
      <KnowledgeScreen />
    </Suspense>
  );
}
