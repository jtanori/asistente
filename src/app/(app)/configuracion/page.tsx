import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import SettingsForm from "@/components/settings-form";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ConfiguracionPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const rows = await db
    .select()
    .from(settings)
    .where(eq(settings.tenantId, user.tenantId))
    .orderBy(desc(settings.updatedAt))
    .limit(1);

  const row = rows[0];

  if (!row) {
    return (
      <>
        <h1 className="page-title">Configuración</h1>
        <p className="empty">Aún no hay configuración guardada para este negocio.</p>
      </>
    );
  }

  return (
    <>
      <h1 className="page-title">Configuración</h1>
      <SettingsForm
        draft={row.draft}
        draftSavedAt={row.draftSavedAt ? row.draftSavedAt.toISOString() : null}
        publishedAt={row.publishedAt ? row.publishedAt.toISOString() : null}
      />
    </>
  );
}
