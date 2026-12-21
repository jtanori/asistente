import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });

  const { id } = await context.params;

  const rows = await db
    .select({
      messageId: messages.id,
      conversationId: messages.conversationId,
      status: messages.status,
      conversationStatus: conversations.status,
      tenantId: conversations.tenantId,
    })
    .from(messages)
    .innerJoin(conversations, eq(messages.conversationId, conversations.id))
    .where(and(eq(messages.id, id), eq(conversations.tenantId, user.tenantId)))
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.json({ ok: false, error: "No existe." }, { status: 404 });
  }

  const row = rows[0];
  if (row.status !== "fallido") {
    return NextResponse.json({ ok: true, status: row.status });
  }

  await db.update(messages).set({ status: "enviado" }).where(eq(messages.id, row.messageId));

  if (row.conversationStatus === "espera") {
    await db
      .update(conversations)
      .set({ status: "asistente" })
      .where(eq(conversations.id, row.conversationId));
  }

  return NextResponse.json({ ok: true, status: "enviado" });
}
