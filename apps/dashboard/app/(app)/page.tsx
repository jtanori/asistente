import { Suspense } from "react";
import { InboxScreen } from "@/components/inbox/inbox-screen";

export default function InboxPage() {
  return (
    <Suspense fallback={<p className="loading">Cargando bandeja…</p>}>
      <InboxScreen />
    </Suspense>
  );
}
