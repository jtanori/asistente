import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    username?: string;
    password?: string;
  };

  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");

  await ensureSeeded();

  const rows = await db.select().from(users).where(eq(users.username, username)).limit(1);
  if (rows.length === 0 || !verifyPassword(password, rows[0].passwordHash)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  await createSession(rows[0].id);
  return NextResponse.json({ ok: true });
}
