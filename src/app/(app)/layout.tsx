import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import Nav from "@/components/nav";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <>
      <Nav wordmark={`Asistente — ${user.tenantName}`} />
      <main className="wrap page">{children}</main>
    </>
  );
}
