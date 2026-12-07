import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  groups,
  bankAccounts,
  brands,
  brandLocks,
  deposits,
  withdrawals,
  staff,
} from "@/db/schema";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const [g, a, b] = await Promise.all([
    db.select().from(groups).orderBy(asc(groups.id)),
    db.select().from(bankAccounts).orderBy(asc(bankAccounts.id)),
    db.select().from(brands).orderBy(asc(brands.id)),
  ]);
  return NextResponse.json({
    groups: g,
    accounts: a.map((acc) => ({
      ...acc,
      groupName: g.find((x) => x.id === acc.groupId)?.name ?? "—",
    })),
    brands: b,
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  const commissionRate = parseFloat(String(body?.commissionRate ?? "2.0"));
  const dailyLimit = parseInt(String(body?.dailyLimit ?? "500000"), 10) || 500000;
  const depositQuota = parseInt(String(body?.depositQuota ?? "200000"), 10) || 200000;
  const actor = String(body?.actor ?? "kurucu");

  if (!name) {
    return NextResponse.json({ error: "Alt grup adı zorunludur." }, { status: 400 });
  }

  const code =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") +
    "-" +
    String(Date.now()).slice(-4);

  const inserted = await db
    .insert(groups)
    .values({
      name,
      code,
      commissionRate: Number.isNaN(commissionRate) ? 2.0 : commissionRate,
      dailyLimit,
      depositQuota,
      weight: 0,
    })
    .returning();

  await logAudit({
    actor,
    actorRole: "admin",
    action: "GRUP_OLUSTUR",
    target: name,
    details: `Günlük limit: ${dailyLimit} ₺, Kota: ${depositQuota} ₺, Komisyon: %${commissionRate}`,
  });

  return NextResponse.json({ group: inserted[0] });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = parseInt(searchParams.get("id") ?? "", 10);
  if (!id) return NextResponse.json({ error: "Grup bulunamadı." }, { status: 404 });

  const target = (await db.select().from(groups).where(eq(groups.id, id)).limit(1))[0];
  if (!target) return NextResponse.json({ error: "Grup bulunamadı." }, { status: 404 });

  await db.update(deposits).set({ groupId: null, bankAccountId: null }).where(eq(deposits.groupId, id));
  await db.update(withdrawals).set({ groupId: null }).where(eq(withdrawals.groupId, id));
  await db.update(staff).set({ groupId: null }).where(eq(staff.groupId, id));
  await db.delete(brandLocks).where(eq(brandLocks.groupId, id));
  await db.delete(bankAccounts).where(eq(bankAccounts.groupId, id));
  await db.delete(groups).where(eq(groups.id, id));

  await logAudit({
    actor: "kurucu",
    actorRole: "admin",
    action: "GRUP_SIL",
    target: target.name,
    details: `Grup ve bağlı IBAN hesapları kaldırıldı.`,
  });

  return NextResponse.json({ ok: true });
}
