import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversations, messages } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });

  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { body?: string };
  const text = String(body.body ?? "").trim();

  if (!text) {
    return NextResponse.json({ ok: false, error: "Escribe un mensaje." }, { status: 400 });
  }
  if (text.length > 2000) {
    return NextResponse.json({ ok: false, error: "El mensaje es demasiado largo." }, { status: 400 });
  }

  const rows = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.tenantId, user.tenantId)))
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.json({ ok: false, error: "No existe." }, { status: 404 });
  }

  const conversation = rows[0];
  if (conversation.status !== "persona") {
    return NextResponse.json(
      { ok: false, error: "Toma la conversación antes de responder." },
      { status: 409 },
    );
  }

  const now = new Date();
  await db.insert(messages).values({
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    conversationId: conversation.id,
    sender: "personal",
    body: text,
    status: "enviado",
    createdAt: now,
  });

  await db
    .update(conversations)
    .set({ lastMessageAt: now, lastMessagePreview: text })
    .where(eq(conversations.id, conversation.id));

  return NextResponse.json({ ok: true });
}
