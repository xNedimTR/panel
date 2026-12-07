import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  brands,
  players,
  withdrawals,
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
  const customerIban = String(body?.iban ?? "").trim();
  const customerBank = String(body?.bankName ?? "Havale/EFT").trim();
  const customerIp = String(body?.customerIp ?? "127.0.0.1").trim();

  if (!fullName || !username || !customerIban || !amount || amount <= 0) {
    return NextResponse.json(
      { error: "username, fullName, iban ve amount zorunludur." },
      { status: 400 }
    );
  }

  const bl = await db.select().from(blacklist);
  const hit = bl.find(
    (b) =>
      (b.ruleType === "IP" && b.value === customerIp) ||
      (b.ruleType === "IBAN" &&
        b.value.replace(/\s/g, "").toLowerCase() ===
          customerIban.replace(/\s/g, "").toLowerCase()) ||
      (b.ruleType === "USERNAME" &&
        b.value.toLowerCase() === username.toLowerCase())
  );
  if (hit) {
    await db.insert(webhookLogs).values({
      brandId: brand.id,
      endpoint: "/api/v1/withdrawals/create",
      status: "error",
      httpCode: 403,
      message: `Kara liste engeli (${hit.ruleType}: ${hit.value})`,
    });
    return NextResponse.json(
      { error: `Çekim kara liste tarafından engellendi: ${hit.reason}` },
      { status: 403 }
    );
  }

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
        iban: customerIban,
        bankName: customerBank,
      })
      .returning();
    player = insertedP[0];
  }

  const orderId = makeOrderId("wd");
  const inserted = await db
    .insert(withdrawals)
    .values({
      orderId,
      playerId: player.id,
      brandId: brand.id,
      amount,
      customerIban,
      customerBank,
      customerIp,
      status: "PENDING_ADMIN_DISPATCH",
      note: isInternalTest ? "API Simülasyon Testi" : "Site API üzerinden geldi",
    })
    .returning();

  await db.insert(webhookLogs).values({
    brandId: brand.id,
    endpoint: "/api/v1/withdrawals/create",
    status: "success",
    httpCode: 200,
    message: `${orderId} (${amount} ₺) admin havuzuna düştü.`,
  });

  await logAudit({
    actor: brand.name,
    actorRole: "merchant",
    action: "API_CEKIM_GELDI",
    target: orderId,
    details: `${fullName} (@${username}) — ${amount} ₺ çekim talebi admin havuzuna eklendi.`,
    ipAddress: customerIp,
  });

  return NextResponse.json({
    ok: true,
    orderId,
    status: inserted[0].status,
  });
}
