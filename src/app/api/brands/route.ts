import { NextResponse } from "next/server";
import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import { brands, staff, deposits, withdrawals, webhookLogs } from "@/db/schema";
import { logAudit } from "@/lib/audit";

export async function GET() {
  const [allBrands, allDeps, allWds, logs] = await Promise.all([
    db.select().from(brands).orderBy(asc(brands.id)),
    db.select().from(deposits),
    db.select().from(withdrawals),
    db.select().from(webhookLogs).orderBy(desc(webhookLogs.createdAt)).limit(100),
  ]);

  const enriched = allBrands.map((b) => {
    const txCount =
      allDeps.filter((d) => d.brandId === b.id).length +
      allWds.filter((w) => w.brandId === b.id).length;
    const bLogs = logs.filter((l) => l.brandId === b.id);
    const errorCount = bLogs.filter((l) => l.status === "error").length;
    return {
      ...b,
      txCount,
      logCount: bLogs.length,
      errorCount,
      lastWebhookStatus: bLogs[0]?.status ?? (b.webhookUrl ? "ready" : "none"),
      recentLogs: bLogs.slice(0, 10),
    };
  });

  return NextResponse.json({ brands: enriched });
}

// Yeni site / marka entegrasyonu + ilk site yöneticisi (BRAND_USER)
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  const depositCommission = parseFloat(String(body?.depositCommission ?? "3.5"));
  const withdrawCommission = parseFloat(String(body?.withdrawCommission ?? "1.0"));
  const webhookUrl = String(body?.webhookUrl ?? "").trim();
  const username = String(body?.username ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");

  if (!name || !username || password.length < 6) {
    return NextResponse.json(
      { error: "Marka adı, kullanıcı adı ve en az 6 karakterli şifre zorunludur." },
      { status: 400 }
    );
  }

  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") +
    "-" +
    String(Date.now()).slice(-5);

  const apiKey = `pv_live_${Math.random().toString(36).slice(2, 12)}`;
  const apiSecret = `sec_${Math.random().toString(36).slice(2, 18)}${Math.random()
    .toString(36)
    .slice(2, 10)}`;

  const inserted = await db
    .insert(brands)
    .values({
      name,
      slug,
      depositCommission: Number.isNaN(depositCommission) ? 3.5 : depositCommission,
      withdrawCommission: Number.isNaN(withdrawCommission) ? 1.0 : withdrawCommission,
      webhookUrl,
      apiKey,
      apiSecret,
      isActive: true,
    })
    .returning();

  await db.insert(staff).values({
    name: `${name} Yöneticisi`,
    username,
    email: `${username}@partner.internal`,
    password,
    role: "merchant",
    department: name,
  });

  await db.insert(webhookLogs).values({
    brandId: inserted[0].id,
    endpoint: webhookUrl || "tanımsız",
    status: webhookUrl ? "success" : "error",
    httpCode: webhookUrl ? 200 : 400,
    message: webhookUrl
      ? "Site entegrasyonu oluşturuldu."
      : "Webhook URL tanımlanmadı.",
  });

  await logAudit({
    actor: "kurucu",
    actorRole: "admin",
    action: "SITE_EKLE",
    target: name,
    details: `API Key üretildi: ${apiKey}, Yönetici: @${username}`,
  });

  return NextResponse.json({ brand: inserted[0], apiKey, apiSecret });
}
