import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type Payload = {
  checklist?: Record<string, unknown>;
  text?: string;
  publish?: boolean;
};

function validateConfig(config: Record<string, unknown>): string[] {
  const errors: string[] = [];

  const horario = config.horario;
  if (typeof horario !== "string" || horario.trim() === "") {
    errors.push("horario: escribe el horario de atención");
  }

  if (config.idioma !== "es" && config.idioma !== "en") {
    errors.push("idioma: usa es o en");
  }

  const servicios = config.servicios;
  if (
    !Array.isArray(servicios) ||
    servicios.length === 0 ||
    servicios.some((item) => typeof item !== "string" || item.trim() === "")
  ) {
    errors.push("servicios: agrega al menos un servicio");
  }

  const saludo = config.saludo;
  if (typeof saludo !== "string" || saludo.trim() === "") {
    errors.push("saludo: escribe el saludo inicial");
  }

  return errors;
}

export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as Payload;

  let config: Record<string, unknown>;
  try {
    const parsed = JSON.parse(String(body.text ?? ""));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { ok: false, errors: ["config: debe ser un objeto"] },
        { status: 422 },
      );
    }
    config = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, errors: ["config: el JSON no es válido"] },
      { status: 422 },
    );
  }

  if (body.publish) {
    const errors = validateConfig(config);
    if (errors.length > 0) {
      return NextResponse.json({ ok: false, errors }, { status: 422 });
    }
  }

  const checklist =
    body.checklist && typeof body.checklist === "object" ? body.checklist : {};
  const now = new Date();
  const value = { checklist, config };

  const rows = await db
    .select({ id: settings.id })
    .from(settings)
    .where(eq(settings.tenantId, user.tenantId))
    .limit(1);

  if (rows.length === 0) {
    await db.insert(settings).values({
      id: `cfg-${Date.now()}`,
      tenantId: user.tenantId,
      draft: value,
      published: body.publish ? value : {},
      draftSavedAt: now,
      publishedAt: body.publish ? now : null,
      updatedAt: now,
    });
    return NextResponse.json({ ok: true, publish: Boolean(body.publish) });
  }

  const patch: Partial<typeof settings.$inferInsert> = { draft: value, updatedAt: now };
  if (body.publish) {
    patch.published = value;
    patch.publishedAt = now;
  } else {
    patch.draftSavedAt = now;
  }

  await db.update(settings).set(patch).where(and(eq(settings.id, rows[0].id)));
  return NextResponse.json({ ok: true, publish: Boolean(body.publish) });
}
