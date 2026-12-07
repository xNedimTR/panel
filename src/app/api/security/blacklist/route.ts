import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { blacklist } from "@/db/schema";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const rows = await db
    .select()
    .from(blacklist)
    .orderBy(desc(blacklist.createdAt));
  return NextResponse.json({ items: rows });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const mode = String(body?.mode ?? "single");
  const addedBy = String(body?.addedBy ?? "kurucu");

  if (mode === "player") {
    const playerName = String(body?.playerName ?? "").trim();
    const ipAddress = String(body?.ipAddress ?? "").trim();
    const usernames: string[] = Array.isArray(body?.usernames) ? body.usernames : [];
    const ibans: string[] = Array.isArray(body?.ibans) ? body.ibans : [];
    const customReason = String(body?.reason ?? "").trim();
    const baseReason =
      customReason || "Şüpheli oyuncu ve çapraz site / çoklu hesap aktivitesi";

    const existing = await db.select().from(blacklist);
    const has = (rt: string, val: string) =>
      existing.some(
        (x) =>
          x.ruleType === rt && x.value.toLowerCase() === val.toLowerCase()
      );

    const toInsert: (typeof blacklist.$inferInsert)[] = [];

    if (ipAddress && ipAddress !== "—" && !has("IP", ipAddress)) {
      toInsert.push({
        ruleType: "IP",
        value: ipAddress,
        playerName,
        reason: `${baseReason} (Üye: ${playerName} / IP: ${ipAddress})`,
        addedBy,
      });
    }
    for (const ib of ibans) {
      if (ib && !has("IBAN", ib)) {
        toInsert.push({
          ruleType: "IBAN",
          value: ib,
          playerName,
          reason: `${baseReason} (Üye: ${playerName} / IBAN: ${ib})`,
          addedBy,
        });
      }
    }
    for (const u of usernames) {
      if (u && !has("USERNAME", u)) {
        toInsert.push({
          ruleType: "USERNAME",
          value: u,
          playerName,
          reason: `${baseReason} (Üye: ${playerName} / Kullanıcı adı: @${u})`,
          addedBy,
        });
      }
    }
    if (playerName && !has("USER_ID", playerName)) {
      toInsert.push({
        ruleType: "USER_ID",
        value: playerName,
        playerName,
        reason: `${baseReason} (Yasaklı İsim: ${playerName})`,
        addedBy,
      });
    }

    if (toInsert.length > 0) {
      await db.insert(blacklist).values(toInsert);
    }

    await logAudit({
      actor: addedBy,
      actorRole: "admin",
      action: "KARA_LISTE_EKLE",
      target: playerName || ipAddress,
      details: `${toInsert.length} kural eklendi. Gerekçe: ${baseReason}`,
      ipAddress: ipAddress || "127.0.0.1",
    });

    return NextResponse.json({ ok: true, count: toInsert.length });
  }

  const ruleType = String(body?.ruleType ?? "IP").toUpperCase();
  const value = String(body?.value ?? "").trim();
  const playerName = String(body?.playerName ?? "").trim();
  const reason = String(body?.reason ?? "").trim();

  if (!value || !reason) {
    return NextResponse.json(
      { error: "Engellenecek değer ve gerekçe zorunludur." },
      { status: 400 }
    );
  }

  const inserted = await db
    .insert(blacklist)
    .values({
      ruleType,
      value,
      playerName: playerName || value,
      reason: playerName ? `${reason} (Üye: ${playerName})` : reason,
      addedBy,
    })
    .returning();

  await logAudit({
    actor: addedBy,
    actorRole: "admin",
    action: "KARA_LISTE_EKLE",
    target: `${ruleType}: ${value}`,
    details: reason,
  });

  return NextResponse.json({ item: inserted[0] });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = parseInt(searchParams.get("id") ?? "", 10);
  const actor = searchParams.get("actor") ?? "kurucu";
  if (!id) {
    return NextResponse.json({ error: "Kayıt bulunamadı." }, { status: 404 });
  }
  const existing = (
    await db.select().from(blacklist).where(eq(blacklist.id, id)).limit(1)
  )[0];
  if (!existing) {
    return NextResponse.json({ error: "Kayıt bulunamadı." }, { status: 404 });
  }

  await db.delete(blacklist).where(eq(blacklist.id, id));
  await logAudit({
    actor,
    actorRole: "admin",
    action: "KARA_LISTE_KALDIR",
    target: `${existing.ruleType}: ${existing.value}`,
    details: `Engel kaldırıldı. Önceki gerekçe: ${existing.reason}`,
  });

  return NextResponse.json({ ok: true });
}
