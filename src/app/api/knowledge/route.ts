import { NextResponse } from "next/server";
import { db } from "@/db";
import { knowledge } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as {
    category?: string;
    language?: string;
    question?: string;
    answer?: string;
  };

  const category = String(body.category ?? "").trim();
  const question = String(body.question ?? "").trim();
  const answer = String(body.answer ?? "").trim();
  const language = body.language === "en" ? "en" : "es";

  if (!category || !question || !answer) {
    return NextResponse.json(
      { ok: false, error: "Pregunta: completa categoría, pregunta y respuesta." },
      { status: 400 },
    );
  }

  await db.insert(knowledge).values({
    id: `kn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tenantId: user.tenantId,
    category,
    language,
    question,
    answer,
  });

  return NextResponse.json({ ok: true });
}
