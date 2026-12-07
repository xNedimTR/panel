import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { groups, bankAccounts, brands, deposits, withdrawals, staff } from "@/db/schema";

export async function GET() {
  const [g, a, b, d, w, s] = await Promise.all([
    db.select().from(groups),
    db.select().from(bankAccounts),
    db.select().from(brands),
    db.select().from(deposits),
    db.select().from(withdrawals),
    db.select().from(staff),
  ]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isToday = (dt: Date) => new Date(dt) >= today;

  const groupRows = g.map((gr) => {
    const gDep = d.filter((x) => x.groupId === gr.id);
    const gWd = w.filter((x) => x.groupId === gr.id);
    const usedQuota = gDep
      .filter((x) => x.status === "APPROVED")
      .reduce((sum, x) => sum + x.amount, 0);
    const paidWd = gWd
      .filter((x) => x.status === "APPROVED")
      .reduce((sum, x) => sum + x.amount, 0);
    const pendingWd = gWd
      .filter(
        (x) =>
          x.status === "ASSIGNED_TO_GROUP" ||
          x.status === "PENDING_ADMIN_DISPATCH" ||
          x.status === "PENDING_DISPATCH"
      )
      .reduce((sum, x) => sum + x.amount, 0);
    const todayVolume = gDep
      .filter((x) => x.status === "APPROVED" && isToday(x.createdAt))
      .reduce((sum, x) => sum + x.amount, 0);
    const approved = gDep.filter((x) => x.status === "APPROVED").length;
    const total = gDep.length;
    return {
      ...gr,
      personnel: s
        .filter((p) => p.groupId === gr.id)
        .map((p) => `${p.name}${p.status === "passive" ? " (pasif)" : ""}`),
      totalQuota: gr.depositQuota,
      usedQuota,
      remainingQuota: Math.max(0, gr.depositQuota - usedQuota + paidWd),
      paidWithdrawals: paidWd,
      pendingWithdrawals: pendingWd,
      todayVolume,
      approved,
      total,
      successRate: total > 0 ? Math.round((approved / total) * 1000) / 10 : 0,
      cash: gr.depositQuota + paidWd,
    };
  });

  return NextResponse.json({
    groups: groupRows,
    accounts: a.map((acc) => ({
      ...acc,
      groupName: g.find((x) => x.id === acc.groupId)?.name ?? "—",
    })),
    brands: b,
    stats: {
      activeIban: a.filter((x) => x.status === "active").length,
      totalIban: a.length,
      activeGroups: g.filter((x) => x.status === "active").length,
      totalGroups: g.length,
      todayVolume: d
        .filter((x) => x.status === "APPROVED" && isToday(x.createdAt))
        .reduce((sum, x) => sum + x.amount, 0),
      remainingQuota: groupRows
        .filter((x) => x.status === "active")
        .reduce((sum, x) => sum + x.remainingQuota, 0),
    },
  });
}

export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "");
  if (String(body?.requesterRole ?? "") !== "admin") {
    return NextResponse.json(
      { error: "Bu işlem yalnızca kurucu / süper admin tarafından yapılabilir." },
      { status: 403 }
    );
  }

  if (action === "group_status") {
    const id = parseInt(String(body?.groupId ?? ""), 10);
    const status = String(body?.status ?? "active");
    const updated = await db
      .update(groups)
      .set({ status })
      .where(eq(groups.id, id))
      .returning();
    return NextResponse.json({ group: updated[0] });
  }

  if (action === "group_quota") {
    const id = parseInt(String(body?.groupId ?? ""), 10);
    const depositQuota = Math.max(0, parseInt(String(body?.depositQuota ?? "0"), 10) || 0);
    const updated = await db
      .update(groups)
      .set({ depositQuota })
      .where(eq(groups.id, id))
      .returning();
    return NextResponse.json({ group: updated[0] });
  }

  if (action === "weights") {
    const items = Array.isArray(body?.weights) ? body.weights : [];
    for (const it of items) {
      const id = parseInt(String(it?.id ?? ""), 10);
      const weight = Math.min(100, Math.max(0, parseInt(String(it?.weight ?? "0"), 10) || 0));
      if (id) await db.update(groups).set({ weight }).where(eq(groups.id, id));
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "account_toggle") {
    const id = parseInt(String(body?.accountId ?? ""), 10);
    const rows = await db.select().from(bankAccounts).where(eq(bankAccounts.id, id)).limit(1);
    if (!rows[0]) return NextResponse.json({ error: "Hesap bulunamadı." }, { status: 404 });
    const next = rows[0].status === "active" ? "closed" : "active";
    const updated = await db
      .update(bankAccounts)
      .set({ status: next, isActive: next === "active" })
      .where(eq(bankAccounts.id, id))
      .returning();
    return NextResponse.json({ account: updated[0] });
  }

  if (action === "brand_commission") {
    const id = parseInt(String(body?.brandId ?? ""), 10);
    const depositCommission = parseFloat(String(body?.depositCommission ?? "0"));
    const withdrawCommission = parseFloat(String(body?.withdrawCommission ?? "0"));
    if (Number.isNaN(depositCommission) || Number.isNaN(withdrawCommission)) {
      return NextResponse.json({ error: "Geçerli komisyon girin." }, { status: 400 });
    }
    const updated = await db
      .update(brands)
      .set({ depositCommission, withdrawCommission })
      .where(eq(brands.id, id))
      .returning();
    return NextResponse.json({ brand: updated[0] });
  }

  return NextResponse.json({ error: "Geçersiz aksiyon." }, { status: 400 });
}
