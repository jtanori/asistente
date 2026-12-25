import { Suspense } from "react";
import { InboxScreen } from "@/components/inbox/inbox-screen";
import { LoadingState } from "@/components/ui";

export default function InboxPage() {
  return (
    <Suspense fallback={<LoadingState variant="block" />}>
      <InboxScreen />
    </Suspense>
  );
}
