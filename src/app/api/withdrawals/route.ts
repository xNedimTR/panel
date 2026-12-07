import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { withdrawals, players, brands } from "@/db/schema";
import { listWithdrawals } from "@/lib/queries";
import { makeOrderId } from "@/lib/format";

export async function GET() {
  const rows = await listWithdrawals();
  return NextResponse.json({ withdrawals: rows });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const amount = parseInt(String(body?.amount ?? ""), 10);
  const fullName = String(body?.fullName ?? "").trim();
  const brandId = parseInt(String(body?.brandId ?? ""), 10);
  const groupId = body?.groupId ? parseInt(String(body.groupId), 10) : null;
  const iban = String(body?.iban ?? "").trim();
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
        iban: iban,
        bankName: "Manuel",
        note: "Manuel çekim ile oluşturuldu",
      })
      .returning();
    player = inserted[0];
  }

  const inserted = await db
    .insert(withdrawals)
    .values({
      orderId: makeOrderId("wd"),
      playerId: player.id,
      brandId,
      groupId: groupId || null,
      amount,
      customerIban: iban || player.iban,
      customerBank: player.bankName || "Belirtilmedi",
      customerIp: "manuel",
      status: groupId ? "ASSIGNED_TO_GROUP" : "PENDING_ADMIN_DISPATCH",
      assignedAt: groupId ? new Date() : null,
      note: `Manuel çekim — ${createdBy}`,
    })
    .returning();

  return NextResponse.json({ withdrawal: inserted[0] });
}
