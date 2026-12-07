import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bets, players, games } from "@/db/schema";
import { clamp } from "@/lib/format";

export async function GET() {
  const rows = await db
    .select({
      id: bets.id,
      playerId: bets.playerId,
      gameId: bets.gameId,
      amount: bets.amount,
      multiplier: bets.multiplier,
      outcome: bets.outcome,
      payout: bets.payout,
      effectiveChance: bets.effectiveChance,
      createdAt: bets.createdAt,
      playerUsername: players.username,
      gameName: games.name,
    })
    .from(bets)
    .innerJoin(players, eq(bets.playerId, players.id))
    .innerJoin(games, eq(bets.gameId, games.id))
    .orderBy(desc(bets.createdAt))
    .limit(60);
  return NextResponse.json({ bets: rows });
}

// Bahis yerleştir — olasılık motoru:
// Etkin Şans = Oyun Baz Şansı × (Oyuncu Şansı / 45)
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const playerId = parseInt(String(body?.playerId ?? ""), 10);
  const gameId = parseInt(String(body?.gameId ?? ""), 10);
  const amount = parseInt(String(body?.amount ?? ""), 10);

  if (!playerId || !gameId || !amount || amount <= 0) {
    return NextResponse.json(
      { error: "Oyuncu, oyun ve tutar zorunludur." },
      { status: 400 }
    );
  }

  const [pRows, gRows] = await Promise.all([
    db.select().from(players).where(eq(players.id, playerId)).limit(1),
    db.select().from(games).where(eq(games.id, gameId)).limit(1),
  ]);
  const player = pRows[0];
  const game = gRows[0];
  if (!player || !game) {
    return NextResponse.json(
      { error: "Oyuncu veya oyun bulunamadı." },
      { status: 404 }
    );
  }
  if (player.status === "suspended") {
    return NextResponse.json(
      { error: "Oyuncu hesabı askıda, bahis alamaz." },
      { status: 400 }
    );
  }
  if (!game.isActive) {
    return NextResponse.json({ error: "Oyun şu an kapalı." }, { status: 400 });
  }
  if (amount < game.minBet || amount > game.maxBet) {
    return NextResponse.json(
      {
        error: `Bu oyun için bahis limiti ${game.minBet} - ${game.maxBet} TL arasındadır.`,
      },
      { status: 400 }
    );
  }
  if (player.balance < amount) {
    return NextResponse.json(
      { error: "Oyuncunun bakiyesi yetersiz." },
      { status: 400 }
    );
  }

  const effectiveChance = clamp(
    game.winChance * (player.winChance / 45),
    1,
    97
  );
  const win = Math.random() * 100 < effectiveChance;
  // Ortalama kazanç çarpanı, oyunun RTP'sini baz şansa böler.
  const baseMultiplier = game.rtp / game.winChance;
  const multiplier = win
    ? Math.max(
        1.05,
        Math.round(baseMultiplier * (0.6 + Math.random() * 1.1) * 100) / 100
      )
    : 0;
  const payout = win ? Math.round(amount * multiplier) : 0;

  const inserted = await db
    .insert(bets)
    .values({
      playerId,
      gameId,
      amount,
      multiplier,
      outcome: win ? "win" : "loss",
      payout,
      effectiveChance: Math.round(effectiveChance * 10) / 10,
    })
    .returning();

  await db
    .update(players)
    .set({
      balance: player.balance - amount + payout,
      totalWagered: player.totalWagered + amount,
      totalWon: player.totalWon + payout,
      betCount: player.betCount + 1,
      lastActiveAt: new Date(),
    })
    .where(eq(players.id, playerId));

  await db
    .update(games)
    .set({
      totalRounds: game.totalRounds + 1,
      totalWagered: game.totalWagered + amount,
      totalPaidOut: game.totalPaidOut + payout,
    })
    .where(eq(games.id, gameId));

  return NextResponse.json({
    bet: {
      ...inserted[0],
      playerUsername: player.username,
      gameName: game.name,
    },
    newBalance: player.balance - amount + payout,
  });
}
