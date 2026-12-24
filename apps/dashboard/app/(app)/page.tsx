import { Suspense } from "react";
import { InboxScreen } from "@/components/inbox/inbox-screen";
import { LoadingState } from "@/components/ui";

export default function InboxPage() {
  return (
    <Suspense fallback={<LoadingState label="Cargando bandeja…" variant="block" />}>
      <InboxScreen />
    </Suspense>
  );
}
