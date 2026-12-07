import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { games } from "@/db/schema";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const gameId = parseInt(id, 10);
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const updates: Partial<typeof games.$inferInsert> = {};
  if (typeof body.rtp === "number") {
    updates.rtp = Math.min(99.9, Math.max(50, body.rtp));
  }
  if (typeof body.winChance === "number") {
    updates.winChance = Math.min(95, Math.max(1, body.winChance));
  }
  if (typeof body.minBet === "number") updates.minBet = Math.max(1, body.minBet);
  if (typeof body.maxBet === "number")
    updates.maxBet = Math.max(updates.minBet ?? 1, body.maxBet);
  if (typeof body.isActive === "boolean") updates.isActive = body.isActive;
  if (typeof body.volatility === "string") updates.volatility = body.volatility;

  const updated = await db
    .update(games)
    .set(updates)
    .where(eq(games.id, gameId))
    .returning();

  if (!updated[0]) {
    return NextResponse.json({ error: "Oyun bulunamadı." }, { status: 404 });
  }
  return NextResponse.json({ game: updated[0] });
}
