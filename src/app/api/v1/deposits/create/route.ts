import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  brands,
  players,
  groups,
  bankAccounts,
  brandLocks,
  deposits,
  blacklist,
  webhookLogs,
} from "@/db/schema";
import { verifyPrimeSignature } from "@/lib/hmac";
import { makeOrderId } from "@/lib/format";
import { logAudit } from "@/lib/audit";

export async function POST(req: Request) {
  const rawBody = await req.text();
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON gövdesi." }, { status: 400 });
  }

  const apiKey = req.headers.get("x-prime-key") || String(body?.apiKey ?? "");
  const ts = req.headers.get("x-prime-timestamp") || "";
  const sig = req.headers.get("x-prime-signature") || "";
  const isInternalTest = body?.internalTest === true;

  if (!apiKey) {
    return NextResponse.json(
      { error: "x-prime-key başlığı zorunludur." },
      { status: 401 }
    );
  }

  const brand = (
    await db.select().from(brands).where(eq(brands.apiKey, apiKey)).limit(1)
  )[0];
  if (!brand) {
    return NextResponse.json({ error: "Geçersiz API Key." }, { status: 401 });
  }
  if (!brand.isActive) {
    return NextResponse.json(
      { error: "Bu site entegrasyonu şu an durdurulmuş." },
      { status: 403 }
    );
  }

  if (!isInternalTest && !verifyPrimeSignature(brand.apiSecret, ts, rawBody, sig)) {
    return NextResponse.json(
      { error: "HMAC-SHA256 imza doğrulaması başarısız (x-prime-signature)." },
      { status: 401 }
    );
  }

  const amount = parseInt(String(body?.amount ?? ""), 10);
  const fullName = String(body?.fullName ?? "").trim();
  const username = String(body?.username ?? "").trim();
  const customerIp = String(body?.customerIp ?? "127.0.0.1").trim();
  const senderBank = String(body?.senderBank ?? "Havale/EFT").trim();

  if (!fullName || !username || !amount || amount <= 0) {
    return NextResponse.json(
      { error: "username, fullName ve amount alanları zorunludur." },
      { status: 400 }
    );
  }

  // Kara liste kontrolü
  const bl = await db.select().from(blacklist);
  const hit = bl.find(
    (b) =>
      (b.ruleType === "IP" && b.value === customerIp) ||
      (b.ruleType === "USERNAME" &&
        b.value.toLowerCase() === username.toLowerCase()) ||
      (b.ruleType === "USER_ID" &&
        b.value.toLowerCase() === fullName.toLowerCase())
  );
  if (hit) {
    await db.insert(webhookLogs).values({
      brandId: brand.id,
      endpoint: "/api/v1/deposits/create",
      status: "error",
      httpCode: 403,
      message: `Kara liste engeli (${hit.ruleType}: ${hit.value})`,
    });
    return NextResponse.json(
      { error: `İşlem kara liste tarafından engellendi: ${hit.reason}` },
      { status: 403 }
    );
  }

  // Oyuncuyu bul veya oluştur
  let player = (
    await db.select().from(players).where(eq(players.username, username)).limit(1)
  )[0];
  if (!player) {
    const insertedP = await db
      .insert(players)
      .values({
        username,
        fullName,
        email: `${username}@${brand.slug}.site`,
        ipAddress: customerIp,
        bankName: senderBank,
      })
      .returning();
    player = insertedP[0];
  }

  // Dağıtım: önce marka kilidi, sonra aktif gruplar ağırlık oranı
  const [locks, allGroups, allAccs] = await Promise.all([
    db.select().from(brandLocks).where(eq(brandLocks.brandId, brand.id)),
    db.select().from(groups),
    db.select().from(bankAccounts),
  ]);

  let targetGroupId: number | null = locks.find((l) => l.status === "active")?.groupId ?? null;
  if (!targetGroupId) {
    const activeGroups = allGroups.filter((g) => g.status === "active");
    if (activeGroups.length > 0) {
      const totalW = activeGroups.reduce((s, g) => s + Math.max(1, g.weight), 0);
      let r = Math.random() * totalW;
      for (const g of activeGroups) {
        r -= Math.max(1, g.weight);
        if (r <= 0) {
          targetGroupId = g.id;
          break;
        }
      }
      if (!targetGroupId) targetGroupId = activeGroups[0].id;
    }
  }

  const targetAcc = targetGroupId
    ? allAccs.find((a) => a.groupId === targetGroupId && a.status === "active") ?? null
    : null;

  const orderId = makeOrderId("dp");
  const inserted = await db
    .insert(deposits)
    .values({
      orderId,
      playerId: player.id,
      brandId: brand.id,
      groupId: targetGroupId,
      bankAccountId: targetAcc?.id ?? null,
      amount,
      method: "Havale/EFT",
      senderBank,
      customerIp,
      status: "PAYMENT_NOTIFIED",
      assignedAt: targetGroupId ? new Date() : null,
      note: isInternalTest ? "API Simülasyon Testi" : "Site API üzerinden geldi",
    })
    .returning();

  await db.insert(webhookLogs).values({
    brandId: brand.id,
    endpoint: "/api/v1/deposits/create",
    status: "success",
    httpCode: 200,
    message: `${orderId} (${amount} ₺) yatırım masasına düştü.`,
  });

  await logAudit({
    actor: brand.name,
    actorRole: "merchant",
    action: "API_YATIRIM_GELDI",
    target: orderId,
    details: `${fullName} (@${username}) — ${amount} ₺ yatırım talebi.`,
    ipAddress: customerIp,
  });

  return NextResponse.json({
    ok: true,
    orderId,
    status: inserted[0].status,
    assignedGroupId: targetGroupId,
    assignedAccount: targetAcc
      ? { bankName: targetAcc.bankName, iban: targetAcc.iban, holderName: targetAcc.holderName }
      : null,
  });
}
