import { and, asc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import Composer from "@/components/composer";
import OwnershipButton from "@/components/ownership-button";
import RetryButton from "@/components/retry-button";
import Status from "@/components/status";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { fmtTime } from "@/lib/format";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const SENDER_LABELS: Record<string, string> = {
  cliente: "Cliente",
  asistente: "Asistente",
  personal: "Tú",
};

export default async function ConversacionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { id } = await params;

  const rows = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.tenantId, user.tenantId)))
    .limit(1);

  if (rows.length === 0) notFound();
  const conversation = rows[0];

  const thread = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversation.id))
    .orderBy(asc(messages.createdAt));

  return (
    <>
      <div className="row-between">
        <div>
          <h1 className="page-title">{conversation.customerName}</h1>
          <div className="row mt-8">
            <Status status={conversation.status} />
            <span className="meta">{conversation.phone}</span>
          </div>
        </div>
        <OwnershipButton id={conversation.id} status={conversation.status} />
      </div>

      <hr className="hairline" />

      <section className="section">
        {thread.length === 0 ? (
          <p className="empty">Todavía no hay mensajes en esta conversación.</p>
        ) : (
          <div className="thread">
            {thread.map((message) => {
              const fromCustomer = message.sender === "cliente";
              const failed = message.status === "fallido";
              return (
                <article
                  key={message.id}
                  className={`message ${fromCustomer ? "message-customer" : "message-staff"}`}
                >
                  <div className="bubble">{message.body}</div>
                  <div className="caption">
                    {SENDER_LABELS[message.sender] ?? message.sender} · {fmtTime(message.createdAt)}
                    {failed ? (
                      <>
                        <span className="danger-text"> · No se entregó</span>
                        <RetryButton id={message.id} />
                      </>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <hr className="hairline" />

      <section className="section">
        <h2 className="section-title">Responder</h2>
        {conversation.status === "persona" ? (
          <Composer id={conversation.id} />
        ) : (
          <p className="note">
            Toma la conversación para responder. El asistente no responderá mientras tanto.
          </p>
        )}
      </section>
    </>
  );
}
