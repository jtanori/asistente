import { Suspense } from "react";
import { InboxScreen } from "@/components/inbox/inbox-screen";
import { Skeleton } from "@/components/acme/skeleton";

export default function InboxPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <Skeleton className="h-8 w-48" />
        </div>
      }
    >
      <InboxScreen />
    </Suspense>
  );
}
