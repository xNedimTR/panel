import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { players, games, deposits, withdrawals, bets } from "@/db/schema";
import { getPoolBalance, getPoolTarget } from "@/lib/server";

export async function GET() {
  const [allPlayers, allGames, allDep, allWd, recentBetRows] = await Promise.all([
    db.select().from(players),
    db.select().from(games),
    db.select().from(deposits),
    db.select().from(withdrawals),
    db
      .select({
        id: bets.id,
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
      .limit(15),
  ]);

  const poolBalance = await getPoolBalance();
  const poolTarget = await getPoolTarget();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isToday = (d: Date) => new Date(d) >= today;

  const approvedDep = allDep.filter((t) => t.status === "APPROVED");
  const approvedWd = allWd.filter((t) => t.status === "APPROVED");
  const pendingDep = allDep.filter((t) => t.status === "PAYMENT_NOTIFIED");
  const pendingWd = allWd.filter(
    (t) =>
      t.status === "PENDING_ADMIN_DISPATCH" ||
      t.status === "PENDING_DISPATCH" ||
      t.status === "ASSIGNED_TO_GROUP"
  );

  const totalWagered = allPlayers.reduce((s, p) => s + p.totalWagered, 0);
  const totalWon = allPlayers.reduce((s, p) => s + p.totalWon, 0);

  const dayNames = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
  const chart7d = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toDateString();
    const dep = approvedDep
      .filter((t) => new Date(t.createdAt).toDateString() === key)
      .reduce((s, t) => s + t.amount, 0);
    const wd = approvedWd
      .filter((t) => new Date(t.createdAt).toDateString() === key)
      .reduce((s, t) => s + t.amount, 0);
    return { day: dayNames[d.getDay()], deposits: dep, withdrawals: wd };
  });

  return NextResponse.json({
    kpis: {
      totalPlayers: allPlayers.length,
      activePlayers: allPlayers.filter((p) => p.status !== "suspended").length,
      vipPlayers: allPlayers.filter((p) => p.status === "vip").length,
      totalBalance: allPlayers.reduce((s, p) => s + p.balance, 0),
      poolBalance,
      poolTarget,
      pendingDepositsCount: pendingDep.length,
      pendingDepositsSum: pendingDep.reduce((s, t) => s + t.amount, 0),
      pendingWithdrawalsCount: pendingWd.length,
      pendingWithdrawalsSum: pendingWd.reduce((s, t) => s + t.amount, 0),
      todayDeposits: approvedDep
        .filter((t) => isToday(t.createdAt))
        .reduce((s, t) => s + t.amount, 0),
      todayWithdrawals: approvedWd
        .filter((t) => isToday(t.createdAt))
        .reduce((s, t) => s + t.amount, 0),
      totalWagered,
      totalWon,
      ggr: totalWagered - totalWon,
      totalBets: allPlayers.reduce((s, p) => s + p.betCount, 0),
      activeGames: allGames.filter((g) => g.isActive).length,
      totalGames: allGames.length,
    },
    chart7d,
    recentBets: recentBetRows,
  });
}
