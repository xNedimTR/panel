import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { deposits, players, brands, bankAccounts } from "@/db/schema";
import { listDeposits } from "@/lib/queries";
import { makeOrderId } from "@/lib/format";
import { adjustPool } from "@/lib/server";

export async function GET() {
  const rows = await listDeposits();
  return NextResponse.json({ deposits: rows });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const amount = parseInt(String(body?.amount ?? ""), 10);
  const fullName = String(body?.fullName ?? "").trim();
  const brandId = parseInt(String(body?.brandId ?? ""), 10);
  const groupId = body?.groupId ? parseInt(String(body.groupId), 10) : null;
  const createdBy = String(body?.createdBy ?? "kurucu");

  if (!fullName || !amount || amount <= 0 || !brandId) {
    return NextResponse.json(
      { error: "Müşteri adı, marka ve tutar zorunludur." },
      { status: 400 }
    );
  }

  const brand = (
    await db.select().from(brands).where(eq(brands.id, brandId)).limit(1)
  )[0];
  if (!brand) {
    return NextResponse.json({ error: "Marka bulunamadı." }, { status: 404 });
  }

  let player = (
    await db.select().from(players).where(eq(players.fullName, fullName)).limit(1)
  )[0];
  if (!player) {
    const uname =
      fullName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "")
        .slice(0, 12) + String(Date.now()).slice(-4);
    const inserted = await db
      .insert(players)
      .values({
        username: uname,
        fullName,
        email: `${uname}@manuel.local`,
        phone: "",
        ipAddress: "manuel",
        note: "Manuel işlem ile oluşturuldu",
      })
      .returning();
    player = inserted[0];
  }

  let bankAccountId: number | null = null;
  if (groupId) {
    const acc = (
      await db
        .select()
        .from(bankAccounts)
        .where(eq(bankAccounts.groupId, groupId))
        .limit(1)
    )[0];
    bankAccountId = acc?.id ?? null;
  }

  const inserted = await db
    .insert(deposits)
    .values({
      orderId: makeOrderId("dp"),
      playerId: player.id,
      brandId,
      groupId: groupId || null,
      bankAccountId,
      amount,
      method: "Havale/EFT",
      senderBank: "Manuel kayıt",
      customerIp: "manuel",
      status: "PAYMENT_NOTIFIED",
      isManual: true,
      assignedAt: groupId ? new Date() : null,
      note: `Manuel yatırım — ${createdBy}`,
    })
    .returning();

  return NextResponse.json({ deposit: inserted[0] });
}
