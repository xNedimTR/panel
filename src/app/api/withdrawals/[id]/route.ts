import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { withdrawals, players, groups } from "@/db/schema";
import { adjustPool, getPoolBalance } from "@/lib/server";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const wdId = parseInt(id, 10);
  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "");
  const processedBy = String(body?.processedBy ?? "Panel");

  const wd = (
    await db.select().from(withdrawals).where(eq(withdrawals.id, wdId)).limit(1)
  )[0];
  if (!wd) {
    return NextResponse.json({ error: "İşlem bulunamadı." }, { status: 404 });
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
    const g = (await db.select().from(groups).where(eq(groups.id, groupId)).limit(1))[0];
    const updated = await db
      .update(withdrawals)
      .set({
        groupId,
        status: "ASSIGNED_TO_GROUP",
        assignedAt: new Date(),
        returnedFromGroup: "",
      })
      .where(eq(withdrawals.id, wdId))
      .returning();
    await logAudit({
      actor: processedBy,
      actorRole: "admin",
      action: "CEKIM_GRUBA_AKTAR",
      target: wd.orderId,
      details: `${wd.amount} ₺ çekim "${g?.name ?? groupId}" grubuna aktarıldı.`,
    });
    return NextResponse.json({ withdrawal: updated[0] });
  }

  if (action === "return_to_pool") {
    if (String(body?.requesterRole ?? "") !== "admin") {
      return NextResponse.json(
        { error: "Bu işlem yalnızca kurucu tarafından yapılabilir." },
        { status: 403 }
      );
    }
    const updated = await db
      .update(withdrawals)
      .set({
        status: "PENDING_ADMIN_DISPATCH",
        returnedFromGroup: body?.groupName ?? wd.returnedFromGroup,
        groupId: null,
      })
      .where(eq(withdrawals.id, wdId))
      .returning();
    return NextResponse.json({ withdrawal: updated[0] });
  }

  if (action === "attach_dekont") {
    const ref = String(body?.dekontRef ?? "").trim();
    const fileName = String(body?.dekontFileName ?? "").trim();
    if (!ref && !fileName) {
      return NextResponse.json(
        { error: "Dekont referansı veya dosya zorunludur." },
        { status: 400 }
      );
    }
    const updated = await db
      .update(withdrawals)
      .set({
        dekontAttached: true,
        dekontRef: ref,
        dekontFileName: fileName,
        dekontAddedBy: processedBy,
        dekontAddedAt: new Date(),
      })
      .where(eq(withdrawals.id, wdId))
      .returning();
    return NextResponse.json({ withdrawal: updated[0] });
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
      .update(withdrawals)
      .set({
        status: "REJECTED",
        rejectReason: reason,
        processedBy,
        processedAt: new Date(),
      })
      .where(eq(withdrawals.id, wdId))
      .returning();
    await logAudit({
      actor: processedBy,
      actorRole: String(body?.requesterRole ?? "employee"),
      action: "CEKIM_RED",
      target: wd.orderId,
      details: `${wd.amount} ₺ çekim reddedildi. Sebep: ${reason}`,
    });
    return NextResponse.json({ withdrawal: updated[0] });
  }

  if (action === "approve") {
    if (!wd.dekontAttached) {
      return NextResponse.json(
        { error: "Dekont eklenmeden çekim onaylanamaz." },
        { status: 400 }
      );
    }
    const player = (
      await db.select().from(players).where(eq(players.id, wd.playerId)).limit(1)
    )[0];
    if (player && player.balance < wd.amount) {
      return NextResponse.json(
        { error: "Oyuncu bakiyesi yetersiz." },
        { status: 400 }
      );
    }
    const pool = await getPoolBalance();
    if (pool < wd.amount) {
      return NextResponse.json(
        { error: "Çekim havuzunda yeterli bakiye yok." },
        { status: 400 }
      );
    }
    if (player) {
      await db
        .update(players)
        .set({
          balance: player.balance - wd.amount,
          totalWithdrawn: player.totalWithdrawn + wd.amount,
        })
        .where(eq(players.id, player.id));
    }
    await adjustPool(-wd.amount);
    const updated = await db
      .update(withdrawals)
      .set({
        status: "APPROVED",
        processedBy,
        processedAt: new Date(),
      })
      .where(eq(withdrawals.id, wdId))
      .returning();
    await logAudit({
      actor: processedBy,
      actorRole: String(body?.requesterRole ?? "employee"),
      action: "CEKIM_ONAY",
      target: wd.orderId,
      details: `${wd.amount} ₺ çekim dekont (${wd.dekontRef || wd.dekontFileName}) ile onaylandı.`,
    });
    return NextResponse.json({ withdrawal: updated[0] });
  }

  return NextResponse.json({ error: "Geçersiz aksiyon." }, { status: 400 });
}
