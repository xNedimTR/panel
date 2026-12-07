import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { deposits, withdrawals, players, brands, groups } from "@/db/schema";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const brandId = searchParams.get("brandId");
  const groupId = searchParams.get("groupId");
  const type = searchParams.get("type");
  const status = searchParams.get("status");

  const [depRows, wdRows, allBrands, allGroups] = await Promise.all([
    db
      .select({
        id: deposits.id,
        orderId: deposits.orderId,
        brandId: deposits.brandId,
        groupId: deposits.groupId,
        amount: deposits.amount,
        status: deposits.status,
        customerIp: deposits.customerIp,
        createdAt: deposits.createdAt,
        playerUsername: players.username,
        playerName: players.fullName,
      })
      .from(deposits)
      .innerJoin(players, eq(deposits.playerId, players.id)),
    db
      .select({
        id: withdrawals.id,
        orderId: withdrawals.orderId,
        brandId: withdrawals.brandId,
        groupId: withdrawals.groupId,
        amount: withdrawals.amount,
        status: withdrawals.status,
        customerIp: withdrawals.customerIp,
        createdAt: withdrawals.createdAt,
        playerUsername: players.username,
        playerName: players.fullName,
      })
      .from(withdrawals)
      .innerJoin(players, eq(withdrawals.playerId, players.id)),
    db.select().from(brands),
    db.select().from(groups),
  ]);

  const brandMap = new Map(allBrands.map((b) => [b.id, b]));
  const groupMap = new Map(allGroups.map((g) => [g.id, g.name]));

  const unified = [
    ...depRows.map((d) => {
      const b = brandMap.get(d.brandId);
      const commRate = b?.depositCommission ?? 3.5;
      return {
        uid: `dep-${d.id}`,
        orderId: d.orderId,
        brandId: d.brandId,
        brandName: b?.name ?? "diamond",
        groupId: d.groupId,
        groupName: d.groupId ? (groupMap.get(d.groupId) ?? "atanmamış") : "atanmamış",
        playerName: d.playerName,
        playerUsername: d.playerUsername,
        customerIp: d.customerIp,
        type: "Yatırım" as const,
        amount: d.amount,
        commission: Math.round(d.amount * (commRate / 100) * 100) / 100,
        status: d.status,
        createdAt: d.createdAt.toISOString(),
      };
    }),
    ...wdRows.map((w) => {
      const b = brandMap.get(w.brandId);
      const commRate = b?.withdrawCommission ?? 1.0;
      return {
        uid: `wd-${w.id}`,
        orderId: w.orderId,
        brandId: w.brandId,
        brandName: b?.name ?? "diamond",
        groupId: w.groupId,
        groupName: w.groupId ? (groupMap.get(w.groupId) ?? "atanmamış") : "atanmamış",
        playerName: w.playerName,
        playerUsername: w.playerUsername,
        customerIp: w.customerIp,
        type: "Çekim" as const,
        amount: w.amount,
        commission: Math.round(w.amount * (commRate / 100) * 100) / 100,
        status: w.status,
        createdAt: w.createdAt.toISOString(),
      };
    }),
  ].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

  const startMs = startDate ? new Date(`${startDate}T00:00:00`).getTime() : null;
  const endMs = endDate ? new Date(`${endDate}T23:59:59.999`).getTime() : null;

  const dateFiltered = unified.filter((r) => {
    const ms = +new Date(r.createdAt);
    if (startMs && ms < startMs) return false;
    if (endMs && ms > endMs) return false;
    return true;
  });

  const filtered = dateFiltered.filter((r) => {
    if (brandId && brandId !== "all" && String(r.brandId) !== brandId) return false;
    if (groupId && groupId !== "all" && String(r.groupId ?? "") !== groupId) return false;
    if (type && type !== "all" && r.type !== type) return false;
    if (status && status !== "all" && r.status !== status) return false;
    return true;
  });

  // Per-brand reconciliation summary for Site Mutabakatı card
  const siteSummary = allBrands
    .filter((b) => !brandId || brandId === "all" || String(b.id) === brandId)
    .map((b) => {
      const rows = dateFiltered.filter((r) => r.brandId === b.id);
      const appDep = rows.filter((r) => r.type === "Yatırım" && r.status === "APPROVED");
      const appWd = rows.filter((r) => r.type === "Çekim" && r.status === "APPROVED");
      const appDepSum = appDep.reduce((s, r) => s + r.amount, 0);
      const appWdSum = appWd.reduce((s, r) => s + r.amount, 0);
      const commissionSum = [...appDep, ...appWd].reduce((s, r) => s + r.commission, 0);
      const rejectedCount = rows.filter((r) => r.status === "REJECTED").length;
      const pendingCount = rows.filter(
        (r) => r.status !== "APPROVED" && r.status !== "REJECTED"
      ).length;
      return {
        brandId: b.id,
        brandName: b.name,
        approvedDeposits: appDepSum,
        approvedDepositsCount: appDep.length,
        approvedWithdrawals: appWdSum,
        approvedWithdrawalsCount: appWd.length,
        commission: commissionSum,
        net: appDepSum - appWdSum - commissionSum,
        rejectedCount,
        pendingCount,
      };
    });

  return NextResponse.json({
    rows: filtered,
    siteSummary,
    brands: allBrands,
    groups: allGroups,
  });
}
