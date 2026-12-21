import { and, count, desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import FilterSelect from "@/components/filter-select";
import Status from "@/components/status";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { fmtDateTime } from "@/lib/format";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const OPTIONS = [
  { value: "todas", label: "Todas" },
  { value: "asistente", label: "Asistente" },
  { value: "espera", label: "Espera atención" },
  { value: "persona", label: "La atiende una persona" },
  { value: "fallidos", label: "Con mensajes fallidos" },
];

export default async function ConversacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const tenantId = user.tenantId;

  const { estado } = await searchParams;
  const filter = OPTIONS.some((option) => option.value === estado) ? estado! : "todas";

  const failedRows = await db
    .select({ conversationId: messages.conversationId })
    .from(messages)
    .innerJoin(conversations, eq(messages.conversationId, conversations.id))
    .where(and(eq(conversations.tenantId, tenantId), eq(messages.status, "fallido")));
  const failedIds = [...new Set(failedRows.map((row) => row.conversationId))];

  let where = eq(conversations.tenantId, tenantId);
  if (filter === "fallidos") {
    where = failedIds.length
      ? and(eq(conversations.tenantId, tenantId), inArray(conversations.id, failedIds))!
      : and(eq(conversations.tenantId, tenantId), eq(conversations.id, "ninguna"))!;
  } else if (filter !== "todas") {
    where = and(eq(conversations.tenantId, tenantId), eq(conversations.status, filter))!;
  }

  const rows = await db
    .select({
      id: conversations.id,
      customerName: conversations.customerName,
      phone: conversations.phone,
      status: conversations.status,
      lastMessageAt: conversations.lastMessageAt,
      lastMessagePreview: conversations.lastMessagePreview,
    })
    .from(conversations)
    .where(where)
    .orderBy(desc(conversations.lastMessageAt));

  const failedIdSet = new Set(failedIds);
  const total = await db
    .select({ n: count() })
    .from(conversations)
    .where(eq(conversations.tenantId, tenantId));

  return (
    <>
      <div className="row-between">
        <h1 className="page-title">Conversaciones</h1>
        <FilterSelect
          param="estado"
          label="Estado"
          value={filter}
          options={OPTIONS}
        />
      </div>

      <div className="mt-24">
        <p className="meta" style={{ marginTop: 0 }}>
          {total[0].n} en total
        </p>

        {rows.length === 0 ? (
          <p className="empty">
            {filter === "todas"
              ? "Aún no hay conversaciones. Cuando llegue un mensaje por WhatsApp aparecerá aquí."
              : "No hay conversaciones con este estado."}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Teléfono</th>
                  <th>Estado</th>
                  <th>Último mensaje</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const hasFailed = failedIdSet.has(row.id);
                  return (
                    <tr key={row.id}>
                      <td>
                        <Link href={`/conversaciones/${row.id}`}>{row.customerName}</Link>
                      </td>
                      <td className="muted">{row.phone}</td>
                      <td>
                        <Status status={row.status} />
                      </td>
                      <td>
                        <div className="cell-stack">
                          <span className="truncate">{row.lastMessagePreview}</span>
                          <span className="meta">{fmtDateTime(row.lastMessageAt)}</span>
                          {hasFailed ? (
                            <span className="meta danger-text">No se entregó un mensaje</span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
