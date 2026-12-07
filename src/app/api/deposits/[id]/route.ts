import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { deposits, players, bankAccounts, groups } from "@/db/schema";
import { adjustPool } from "@/lib/server";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const depId = parseInt(id, 10);
  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "");
  const processedBy = String(body?.processedBy ?? "Panel");

  const dep = (
    await db.select().from(deposits).where(eq(deposits.id, depId)).limit(1)
  )[0];
  if (!dep) {
    return NextResponse.json({ error: "Sipariş bulunamadı." }, { status: 404 });
  }

  if (action === "assign") {
    if (String(body?.requesterRole ?? "") !== "admin") {
      return NextResponse.json(
        { error: "Bu işlem yalnızca kurucu tarafından yapılabilir." },
        { status: 403 }
      );
    }
    const groupId = parseInt(String(body?.groupId ?? ""), 10);
    if (!groupId) {
      return NextResponse.json({ error: "Grup seçiniz." }, { status: 400 });
    }
    let bankAccountId = body?.bankAccountId
      ? parseInt(String(body.bankAccountId), 10)
      : null;
    if (!bankAccountId) {
      const acc = (
        await db
          .select()
          .from(bankAccounts)
          .where(eq(bankAccounts.groupId, groupId))
          .limit(1)
      )[0];
      bankAccountId = acc?.id ?? null;
    }
    const g = (await db.select().from(groups).where(eq(groups.id, groupId)).limit(1))[0];
    const updated = await db
      .update(deposits)
      .set({ groupId, bankAccountId, assignedAt: new Date() })
      .where(eq(deposits.id, depId))
      .returning();
    await logAudit({
      actor: processedBy,
      actorRole: "admin",
      action: "YATIRIM_AKTAR",
      target: dep.orderId,
      details: `${dep.amount} ₺ yatırım "${g?.name ?? groupId}" grubuna aktarıldı.`,
    });
    return NextResponse.json({ deposit: updated[0] });
  }

  if (dep.status !== "PAYMENT_NOTIFIED") {
    return NextResponse.json(
      { error: "Bu sipariş zaten sonuçlandırılmış." },
      { status: 400 }
    );
  }

  if (action === "reject") {
    const reason = String(body?.reason ?? "").trim();
    if (!reason) {
      return NextResponse.json(
        { error: "Red gerekçesi zorunludur." },
        { status: 400 }
      );
    }
    const updated = await db
      .update(deposits)
      .set({
        status: "REJECTED",
        rejectReason: reason,
        processedBy,
        processedAt: new Date(),
      })
      .where(eq(deposits.id, depId))
      .returning();
    await logAudit({
      actor: processedBy,
      actorRole: String(body?.requesterRole ?? "employee"),
      action: "YATIRIM_RED",
      target: dep.orderId,
      details: `${dep.amount} ₺ yatırım reddedildi. Sebep: ${reason}`,
    });
    return NextResponse.json({ deposit: updated[0] });
  }

  if (action === "approve") {
    const player = (
      await db.select().from(players).where(eq(players.id, dep.playerId)).limit(1)
    )[0];
    if (player) {
      await db
        .update(players)
        .set({
          balance: player.balance + dep.amount,
          totalDeposited: player.totalDeposited + dep.amount,
        })
        .where(eq(players.id, player.id));
    }
    await adjustPool(dep.amount);
    const updated = await db
      .update(deposits)
      .set({
        status: "APPROVED",
        processedBy,
        processedAt: new Date(),
      })
      .where(eq(deposits.id, depId))
      .returning();
    await logAudit({
      actor: processedBy,
      actorRole: String(body?.requesterRole ?? "employee"),
      action: "YATIRIM_ONAY",
      target: dep.orderId,
      details: `${dep.amount} ₺ yatırım onaylandı.`,
    });
    return NextResponse.json({ deposit: updated[0] });
  }

  return NextResponse.json({ error: "Geçersiz aksiyon." }, { status: 400 });
}
