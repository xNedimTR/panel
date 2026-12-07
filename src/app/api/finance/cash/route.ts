import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  brands,
  groups,
  deposits,
  withdrawals,
  cashLogs,
  reconciliations,
} from "@/db/schema";
import { logAudit } from "@/lib/audit";
import { getPoolBalance } from "@/lib/server";

export async function GET() {
  const [allBrands, allGroups, allDeps, allWds, logs] = await Promise.all([
    db.select().from(brands),
    db.select().from(groups),
    db.select().from(deposits),
    db.select().from(withdrawals),
    db.select().from(cashLogs).orderBy(desc(cashLogs.createdAt)).limit(100),
  ]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isToday = (d: Date) => new Date(d) >= today;

  const brandSummaries = allBrands.map((b) => {
    const bDeps = allDeps.filter((d) => d.brandId === b.id && d.status === "APPROVED");
    const bWds = allWds.filter((w) => w.brandId === b.id && w.status === "APPROVED");
    const todayDeposit = bDeps
      .filter((d) => isToday(d.createdAt))
      .reduce((s, d) => s + d.amount, 0);
    const totalDeposit = bDeps.reduce((s, d) => s + d.amount, 0);
    const totalWithdrawal = bWds.reduce((s, w) => s + w.amount, 0);
    const netCash = totalDeposit - totalWithdrawal + b.cashBalance;
    return {
      id: b.id,
      name: b.name,
      todayDeposit,
      totalDeposit,
      totalWithdrawal,
      netCash,
      depositCommission: b.depositCommission,
      withdrawCommission: b.withdrawCommission,
    };
  });

  const groupSummaries = allGroups.map((g) => {
    const gDeps = allDeps.filter((d) => d.groupId === g.id && d.status === "APPROVED");
    const gWds = allWds.filter((w) => w.groupId === g.id && w.status === "APPROVED");
    const todayDeposit = gDeps
      .filter((d) => isToday(d.createdAt))
      .reduce((s, d) => s + d.amount, 0);
    const todayWithdrawal = gWds
      .filter((w) => isToday(w.createdAt))
      .reduce((s, w) => s + w.amount, 0);
    const totalDeposit = gDeps.reduce((s, d) => s + d.amount, 0);
    const totalWithdrawal = gWds.reduce((s, w) => s + w.amount, 0);
    const currentCash = totalDeposit - totalWithdrawal + g.depositQuota;
    return {
      id: g.id,
      name: g.name,
      status: g.status,
      dailyLimit: g.dailyLimit,
      depositQuota: g.depositQuota,
      todayDeposit,
      todayWithdrawal,
      totalDeposit,
      totalWithdrawal,
      currentCash,
    };
  });

  return NextResponse.json({
    brands: brandSummaries,
    groups: groupSummaries,
    logs,
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const mode = String(body?.mode ?? "adjust"); // adjust | reconcile
  const targetType = String(body?.targetType ?? "group"); // group | brand
  const targetId = parseInt(String(body?.targetId ?? ""), 10);
  const newAmount = parseInt(String(body?.newAmount ?? ""), 10);
  const pin = String(body?.pin ?? "");
  const actor = String(body?.actor ?? "kurucu");
  const reason = String(body?.reason ?? "").trim();

  if (mode === "adjust" && pin !== "1234" && pin !== "admin123") {
    return NextResponse.json(
      { error: "Hatalı güvenlik PIN kodu. (Varsayılan PIN: 1234)" },
      { status: 403 }
    );
  }
  if (!targetId || Number.isNaN(newAmount) || newAmount < 0) {
    return NextResponse.json(
      { error: "Geçerli hedef kasa ve yeni tutar giriniz." },
      { status: 400 }
    );
  }

  const [allDeps, allWds] = await Promise.all([
    db.select().from(deposits),
    db.select().from(withdrawals),
  ]);

  const fmt = (n: number) =>
    new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: "TRY",
      minimumFractionDigits: 2,
    }).format(n);

  const dateStr = new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

  if (targetType === "brand") {
    const brand = (await db.select().from(brands).where(eq(brands.id, targetId)).limit(1))[0];
    if (!brand) return NextResponse.json({ error: "Marka bulunamadı." }, { status: 404 });

    const totalDep = allDeps
      .filter((d) => d.brandId === brand.id && d.status === "APPROVED")
      .reduce((s, d) => s + d.amount, 0);
    const totalWd = allWds
      .filter((w) => w.brandId === brand.id && w.status === "APPROVED")
      .reduce((s, w) => s + w.amount, 0);

    const oldBalance = totalDep - totalWd + brand.cashBalance;
    const diff = newAmount - oldBalance;
    const updatedAdjustment = brand.cashBalance + diff;

    await db
      .update(brands)
      .set({ cashBalance: updatedAdjustment })
      .where(eq(brands.id, brand.id));

    const logReason =
      mode === "reconcile"
        ? `Gün sonu mutabakat (${dateStr}): Bu kasanın kasası ${fmt(oldBalance)} kadardı, şu anda ${fmt(newAmount)}${reason ? ` — ${reason}` : ""}`
        : reason || `Manuel bakiye düzeltme (${dateStr})`;

    const inserted = await db
      .insert(cashLogs)
      .values({
        targetType: "brand",
        targetName: `${brand.name} (Marka Kasası)`,
        oldBalance,
        diff,
        newBalance: newAmount,
        actor,
        reason: logReason,
      })
      .returning();

    await logAudit({
      actor,
      actorRole: "admin",
      action: mode === "reconcile" ? "GUN_SONU_MUTABAKAT" : "KASA_DUZELTME",
      target: brand.name,
      details: logReason,
    });

    return NextResponse.json({ log: inserted[0] });
  }

  // group target
  const group = (await db.select().from(groups).where(eq(groups.id, targetId)).limit(1))[0];
  if (!group) return NextResponse.json({ error: "Grup bulunamadı." }, { status: 404 });

  const totalDep = allDeps
    .filter((d) => d.groupId === group.id && d.status === "APPROVED")
    .reduce((s, d) => s + d.amount, 0);
  const totalWd = allWds
    .filter((w) => w.groupId === group.id && w.status === "APPROVED")
    .reduce((s, w) => s + w.amount, 0);

  const oldBalance = totalDep - totalWd + group.depositQuota;
  const diff = newAmount - oldBalance;
  const updatedQuota = Math.max(0, group.depositQuota + diff);

  await db
    .update(groups)
    .set({ depositQuota: updatedQuota })
    .where(eq(groups.id, group.id));

  const logReason =
    mode === "reconcile"
      ? `Gün sonu mutabakat (${dateStr}): Bu kasanın kasası ${fmt(oldBalance)} kadardı, şu anda ${fmt(newAmount)}${reason ? ` — ${reason}` : ""}`
      : reason || `Manuel bakiye düzeltme (${dateStr})`;

  const inserted = await db
    .insert(cashLogs)
    .values({
      targetType: "group",
      targetName: `${group.name} (Grup Kasası)`,
      oldBalance,
      diff,
      newBalance: newAmount,
      actor,
      reason: logReason,
    })
    .returning();

  if (mode === "reconcile") {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isToday = (d: Date) => new Date(d) >= today;
    const depositTotal = allDeps
      .filter((d) => d.groupId === group.id && d.status === "APPROVED" && isToday(d.createdAt))
      .reduce((s, d) => s + d.amount, 0);
    const withdrawalTotal = allWds
      .filter((w) => w.groupId === group.id && w.status === "APPROVED" && isToday(w.createdAt))
      .reduce((s, w) => s + w.amount, 0);
    await db.insert(reconciliations).values({
      depositTotal,
      withdrawalTotal,
      expectedPool: oldBalance || (await getPoolBalance()),
      countedPool: newAmount,
      difference: diff,
      status: diff === 0 ? "matched" : "discrepancy",
      createdBy: actor,
      note: logReason,
    });
  }

  await logAudit({
    actor,
    actorRole: "admin",
    action: mode === "reconcile" ? "GUN_SONU_MUTABAKAT" : "KASA_DUZELTME",
    target: group.name,
    details: logReason,
  });

  return NextResponse.json({ log: inserted[0] });
}
