import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import LeadStatusSelect from "@/components/lead-status-select";
import { db } from "@/db";
import { leads } from "@/db/schema";
import { fmtDateTime } from "@/lib/format";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

function payloadText(payload: Record<string, string>): string {
  return Object.entries(payload)
    .map(([key, value]) => `${key}: ${value}`)
    .join(" · ");
}

export default async function ClientesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const rows = await db
    .select()
    .from(leads)
    .where(eq(leads.tenantId, user.tenantId))
    .orderBy(desc(leads.createdAt));

  return (
    <>
      <div className="row-between">
        <h1 className="page-title">Clientes</h1>
        <span className="meta">{rows.length} en total</span>
      </div>

      <div className="mt-24">
        {rows.length === 0 ? (
          <p className="empty">
            Aún no hay clientes. Cuando el asistente tome los datos de un mensaje aparecerán aquí.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Teléfono</th>
                  <th>Datos</th>
                  <th>Registro</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((lead) => (
                  <tr key={lead.id}>
                    <td>{lead.name}</td>
                    <td className="muted">{lead.phone}</td>
                    <td className="muted">{payloadText(lead.payload)}</td>
                    <td className="meta">{fmtDateTime(lead.createdAt)}</td>
                    <td>
                      <LeadStatusSelect id={lead.id} status={lead.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
