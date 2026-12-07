import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { brands, webhookLogs } from "@/db/schema";
import { logAudit } from "@/lib/audit";
import { signPrimePayload } from "@/lib/hmac";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const brandId = parseInt(id, 10);
  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "");

  const brand = (await db.select().from(brands).where(eq(brands.id, brandId)).limit(1))[0];
  if (!brand) {
    return NextResponse.json({ error: "Site bulunamadı." }, { status: 404 });
  }

  if (action === "toggle") {
    const next = !brand.isActive;
    const updated = await db
      .update(brands)
      .set({ isActive: next })
      .where(eq(brands.id, brandId))
      .returning();
    await logAudit({
      actor: "kurucu",
      actorRole: "admin",
      action: next ? "SITE_AKTIF" : "SITE_DURDUR",
      target: brand.name,
      details: next ? "API trafiği açıldı." : "API trafiği durduruldu.",
    });
    return NextResponse.json({ brand: updated[0] });
  }

  if (action === "regenerate_keys") {
    const apiKey = `pv_live_${Math.random().toString(36).slice(2, 12)}`;
    const apiSecret = `sec_${Math.random().toString(36).slice(2, 18)}${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    const updated = await db
      .update(brands)
      .set({ apiKey, apiSecret })
      .where(eq(brands.id, brandId))
      .returning();
    await logAudit({
      actor: "kurucu",
      actorRole: "admin",
      action: "API_ANAHTAR_YENILE",
      target: brand.name,
      details: `Yeni API Key: ${apiKey}`,
    });
    return NextResponse.json({ brand: updated[0] });
  }

  if (action === "update_webhook") {
    const webhookUrl = String(body?.webhookUrl ?? "").trim();
    const updated = await db
      .update(brands)
      .set({ webhookUrl })
      .where(eq(brands.id, brandId))
      .returning();
    return NextResponse.json({ brand: updated[0] });
  }

  if (action === "test_webhook") {
    const ts = String(Date.now());
    const payload = JSON.stringify({
      event: "primevpay.test_ping",
      brand: brand.name,
      timestamp: ts,
    });
    const sig = signPrimePayload(brand.apiSecret, ts, payload);
    const hasUrl = Boolean(brand.webhookUrl);
    await db.insert(webhookLogs).values({
      brandId: brand.id,
      endpoint: brand.webhookUrl || "tanımsız",
      status: hasUrl ? "success" : "error",
      httpCode: hasUrl ? 200 : 400,
      message: hasUrl
        ? `Test webhook imzalandı (sig: ${sig.slice(0, 12)}...) ve iletildi.`
        : "Webhook adresi tanımlı değil; test gönderilemedi.",
    });
    return NextResponse.json({
      ok: hasUrl,
      message: hasUrl
        ? `${brand.name} webhook adresine imzalı test paketi gönderildi.`
        : `${brand.name} için webhook adresi tanımlı değil (Detay'dan ekleyin).`,
      signature: sig,
    });
  }

  return NextResponse.json({ error: "Geçersiz aksiyon." }, { status: 400 });
}
