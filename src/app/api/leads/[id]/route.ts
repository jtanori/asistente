import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { leads } from "@/db/schema";
import { LEAD_STATUS_LABELS } from "@/lib/format";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "No autorizado." }, { status: 401 });

  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { status?: string };
  const status = String(body.status ?? "");

  if (!Object.prototype.hasOwnProperty.call(LEAD_STATUS_LABELS, status)) {
    return NextResponse.json({ ok: false, error: "Estado no reconocido." }, { status: 400 });
  }

  const rows = await db
    .select({ id: leads.id })
    .from(leads)
    .where(and(eq(leads.id, id), eq(leads.tenantId, user.tenantId)))
    .limit(1);

  if (rows.length === 0) {
    return NextResponse.json({ ok: false, error: "No existe." }, { status: 404 });
  }

  await db.update(leads).set({ status }).where(eq(leads.id, id));
  return NextResponse.json({ ok: true });
}
