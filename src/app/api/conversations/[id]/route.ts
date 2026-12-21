import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { conversations } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

async function loadConversation(tenantId: string, id: string) {
  const rows = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.tenantId, tenantId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });

  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { action?: string };

  const conversation = await loadConversation(user.tenantId, id);
  if (!conversation) return NextResponse.json({ ok: false, error: "No existe." }, { status: 404 });

  if (body.action === "take") {
    await db
      .update(conversations)
      .set({ status: "persona" })
      .where(eq(conversations.id, conversation.id));
    return NextResponse.json({ ok: true, status: "persona" });
  }

  if (body.action === "release") {
    await db
      .update(conversations)
      .set({ status: "asistente" })
      .where(eq(conversations.id, conversation.id));
    return NextResponse.json({ ok: true, status: "asistente" });
  }

  return NextResponse.json({ ok: false, error: "Acción no reconocida." }, { status: 400 });
}
