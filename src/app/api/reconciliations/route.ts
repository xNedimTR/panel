import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { reconciliations, deposits, withdrawals } from "@/db/schema";
import { getPoolBalance } from "@/lib/server";

export async function GET() {
  const rows = await db
    .select()
    .from(reconciliations)
    .orderBy(desc(reconciliations.createdAt))
    .limit(60);

  const [allDep, allWd] = await Promise.all([
    db.select().from(deposits),
    db.select().from(withdrawals),
  ]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isToday = (d: Date) => new Date(d) >= today;

  const todayDeposits = allDep
    .filter((t) => t.status === "APPROVED" && isToday(t.createdAt))
    .reduce((s, t) => s + t.amount, 0);
  const todayWithdrawals = allWd
    .filter((t) => t.status === "APPROVED" && isToday(t.createdAt))
    .reduce((s, t) => s + t.amount, 0);
  const poolBalance = await getPoolBalance();

  return NextResponse.json({
    reconciliations: rows,
    today: {
      depositTotal: todayDeposits,
      withdrawalTotal: todayWithdrawals,
      expectedPool: poolBalance,
      netFlow: todayDeposits - todayWithdrawals,
    },
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const countedPool = parseInt(String(body?.countedPool ?? ""), 10);
  const createdBy = String(body?.createdBy ?? "Panel");
  const note = String(body?.note ?? "");

  if (Number.isNaN(countedPool) || countedPool < 0) {
    return NextResponse.json(
      { error: "Sayılan kasa tutarı geçerli bir sayı olmalıdır." },
      { status: 400 }
    );
  }

  const [allDep, allWd] = await Promise.all([
    db.select().from(deposits),
    db.select().from(withdrawals),
  ]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isToday = (d: Date) => new Date(d) >= today;
  const depositTotal = allDep
    .filter((t) => t.status === "APPROVED" && isToday(t.createdAt))
    .reduce((s, t) => s + t.amount, 0);
  const withdrawalTotal = allWd
    .filter((t) => t.status === "APPROVED" && isToday(t.createdAt))
    .reduce((s, t) => s + t.amount, 0);
  const expectedPool = await getPoolBalance();
  const difference = countedPool - expectedPool;

  const inserted = await db
    .insert(reconciliations)
    .values({
      depositTotal,
      withdrawalTotal,
      expectedPool,
      countedPool,
      difference,
      status: difference === 0 ? "matched" : "discrepancy",
      createdBy,
      note,
    })
    .returning();

  return NextResponse.json({ reconciliation: inserted[0] });
}
