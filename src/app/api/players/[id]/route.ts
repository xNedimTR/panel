import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { players } from "@/db/schema";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const playerId = parseInt(id, 10);
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const updates: Partial<typeof players.$inferInsert> = {};
  if (typeof body.winChance === "number") {
    updates.winChance = Math.min(95, Math.max(1, body.winChance));
  }
  if (typeof body.riskLevel === "string") updates.riskLevel = body.riskLevel;
  if (typeof body.status === "string") updates.status = body.status;
  if (typeof body.note === "string") updates.note = body.note;
  if (typeof body.balanceDelta === "number") {
    const rows = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);
    if (!rows[0]) {
      return NextResponse.json({ error: "Oyuncu bulunamadı." }, { status: 404 });
    }
    updates.balance = Math.max(0, rows[0].balance + body.balanceDelta);
  }

  const updated = await db
    .update(players)
    .set(updates)
    .where(eq(players.id, playerId))
    .returning();

  if (!updated[0]) {
    return NextResponse.json({ error: "Oyuncu bulunamadı." }, { status: 404 });
  }
  return NextResponse.json({ player: updated[0] });
}
