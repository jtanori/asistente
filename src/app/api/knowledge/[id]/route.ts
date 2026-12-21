import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { knowledge } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });

  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as {
    category?: string;
    language?: string;
    question?: string;
    answer?: string;
    archived?: boolean;
  };

  const rows = await db
    .select({ id: knowledge.id })
    .from(knowledge)
    .where(and(eq(knowledge.id, id), eq(knowledge.tenantId, user.tenantId)))
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.json({ ok: false, error: "No existe." }, { status: 404 });
  }

  const patch: Partial<typeof knowledge.$inferInsert> = { updatedAt: new Date() };

  if (typeof body.archived === "boolean") {
    patch.archived = body.archived;
  } else {
    const category = String(body.category ?? "").trim();
    const question = String(body.question ?? "").trim();
    const answer = String(body.answer ?? "").trim();
    if (!category || !question || !answer) {
      return NextResponse.json(
        { ok: false, error: "Pregunta: completa categoría, pregunta y respuesta." },
        { status: 400 },
      );
    }
    patch.category = category;
    patch.question = question;
    patch.answer = answer;
    patch.language = body.language === "en" ? "en" : "es";
  }

  await db.update(knowledge).set(patch).where(eq(knowledge.id, id));
  return NextResponse.json({ ok: true });
}
