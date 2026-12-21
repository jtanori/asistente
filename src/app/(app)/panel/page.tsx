import { and, count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import Status from "@/components/status";
import { db } from "@/db";
import { conversations, leads, messages } from "@/db/schema";
import { fmtDateTime } from "@/lib/format";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PanelPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const tenantId = user.tenantId;

  const [total, espera, persona, fallidos, nuevos, recientes] = await Promise.all([
    db
      .select({ n: count() })
      .from(conversations)
      .where(eq(conversations.tenantId, tenantId)),
    db
      .select({ n: count() })
      .from(conversations)
      .where(and(eq(conversations.tenantId, tenantId), eq(conversations.status, "espera"))),
    db
      .select({ n: count() })
      .from(conversations)
      .where(and(eq(conversations.tenantId, tenantId), eq(conversations.status, "persona"))),
    db
      .select({ n: count() })
      .from(messages)
      .innerJoin(conversations, eq(messages.conversationId, conversations.id))
      .where(and(eq(conversations.tenantId, tenantId), eq(messages.status, "fallido"))),
    db
      .select({ n: count() })
      .from(leads)
      .where(and(eq(leads.tenantId, tenantId), eq(leads.status, "nuevo"))),
    db
      .select({
        id: conversations.id,
        customerName: conversations.customerName,
        phone: conversations.phone,
        status: conversations.status,
        lastMessageAt: conversations.lastMessageAt,
        lastMessagePreview: conversations.lastMessagePreview,
      })
      .from(conversations)
      .where(eq(conversations.tenantId, tenantId))
      .orderBy(desc(conversations.lastMessageAt))
      .limit(6),
  ]);

  const stats: Array<{ value: number; label: string }> = [
    { value: total[0].n, label: "Conversaciones" },
    { value: espera[0].n, label: "Espera atención" },
    { value: persona[0].n, label: "Con persona" },
    { value: fallidos[0].n, label: "Mensajes fallidos" },
    { value: nuevos[0].n, label: "Clientes nuevos" },
  ];

  return (
    <>
      <h1 className="page-title">Panel</h1>

      <div className="stats mt-24">
        {stats.map((stat) => (
          <div className="stat" key={stat.label}>
            <div className="stat-number">{stat.value}</div>
            <div className="stat-label">{stat.label}</div>
          </div>
        ))}
      </div>

      <hr className="hairline" />

      <section className="section">
        <h2 className="section-title">Conversaciones recientes</h2>

        {recientes.length === 0 ? (
          <p className="empty">
            Aún no hay conversaciones. Cuando llegue un mensaje por WhatsApp aparecerá aquí.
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
                {recientes.map((conversation) => (
                  <tr key={conversation.id}>
                    <td>
                      <Link href={`/conversaciones/${conversation.id}`}>
                        {conversation.customerName}
                      </Link>
                    </td>
                    <td className="muted">{conversation.phone}</td>
                    <td>
                      <Status status={conversation.status} />
                    </td>
                    <td>
                      <div className="cell-stack">
                        <span className="truncate">{conversation.lastMessagePreview}</span>
                        <span className="meta">{fmtDateTime(conversation.lastMessageAt)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="meta mt-16">
          <Link href="/conversaciones">Ver todas las conversaciones</Link>
        </p>
      </section>
    </>
  );
}
