import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversations, messages, tenants } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { findAutomaticReply } from "@/lib/assistant";

export const dynamic = "force-dynamic";

/**
 * Entrada de mensajes de WhatsApp.
 * Encabezado x-webhook-token debe coincidir con WEBHOOK_TOKEN cuando está definido.
 */
export async function POST(request: Request) {
  await ensureSeeded();

  const expected = process.env.WEBHOOK_TOKEN;
  if (expected && request.headers.get("x-webhook-token") !== expected) {
    return NextResponse.json({ ok: false, error: "token" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    phone?: string;
    name?: string;
    text?: string;
    tenant?: string;
  };

  const phone = String(body.phone ?? "").trim();
  const text = String(body.text ?? "").trim();
  if (!phone || !text) {
    return NextResponse.json({ ok: false, error: "phone y text son requeridos" }, { status: 400 });
  }

  const tenantRows = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(body.tenant ? eq(tenants.slug, String(body.tenant)) : undefined)
    .limit(1);

  if (tenantRows.length === 0) {
    return NextResponse.json({ ok: false, error: "tenant" }, { status: 404 });
  }
  const tenantId = tenantRows[0].id;

  const now = new Date();

  const existing = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.tenantId, tenantId), eq(conversations.phone, phone)))
    .limit(1);

  let conversation: typeof conversations.$inferSelect;

  if (existing.length > 0) {
    conversation = existing[0];
  } else {
    const inserted = await db
      .insert(conversations)
      .values({
        id: `cv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        tenantId,
        customerName: String(body.name ?? "").trim() || phone,
        phone,
        status: "asistente",
        lastMessageAt: now,
        lastMessagePreview: text,
        createdAt: now,
      })
      .returning();
    conversation = inserted[0];
  }

  await db.insert(messages).values({
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    conversationId: conversation.id,
    sender: "cliente",
    body: text,
    status: "enviado",
    createdAt: now,
  });

  let replied = false;
  let nextStatus = conversation.status;

  if (conversation.status === "asistente") {
    const reply = await findAutomaticReply(tenantId, text);
    if (reply) {
      await db.insert(messages).values({
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        conversationId: conversation.id,
        sender: "asistente",
        body: reply.answer,
        status: "enviado",
        createdAt: new Date(now.getTime() + 1000),
      });
      replied = true;
      nextStatus = "asistente";
    } else {
      nextStatus = "espera";
    }
  }

  await db
    .update(conversations)
    .set({ lastMessageAt: now, lastMessagePreview: text, status: nextStatus })
    .where(eq(conversations.id, conversation.id));

  return NextResponse.json({ ok: true, replied, status: nextStatus });
}
