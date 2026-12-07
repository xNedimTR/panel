import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { brandLocks, distributionRules, brands, groups } from "@/db/schema";

export async function GET() {
  const [l, r, b, g] = await Promise.all([
    db.select().from(brandLocks),
    db.select().from(distributionRules),
    db.select().from(brands),
    db.select().from(groups),
  ]);
  return NextResponse.json({
    locks: l.map((x) => ({
      ...x,
      brandName: b.find((y) => y.id === x.brandId)?.name ?? "—",
      groupName: g.find((y) => y.id === x.groupId)?.name ?? "—",
    })),
    rules: r.map((x) => ({
      ...x,
      groupName: x.groupId ? (g.find((y) => y.id === x.groupId)?.name ?? "—") : "—",
    })),
    brands: b,
    groups: g,
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const kind = String(body?.kind ?? "");

  if (kind === "lock") {
    const brandId = parseInt(String(body?.brandId ?? ""), 10);
    const groupId = parseInt(String(body?.groupId ?? ""), 10);
    if (!brandId || !groupId) {
      return NextResponse.json({ error: "Marka ve hedef grup zorunludur." }, { status: 400 });
    }
    const inserted = await db
      .insert(brandLocks)
      .values({ brandId, groupId, priority: 1 })
      .returning();
    return NextResponse.json({ lock: inserted[0] });
  }

  if (kind === "rule") {
    const brandScope = String(body?.brandScope ?? "Tüm Siteler");
    const groupId = body?.groupId ? parseInt(String(body.groupId), 10) : null;
    const minAmount = parseInt(String(body?.minAmount ?? "0"), 10) || 0;
    const maxAmount = parseInt(String(body?.maxAmount ?? "100000"), 10) || 100000;
    const inserted = await db
      .insert(distributionRules)
      .values({
        ruleId: `rr-${Date.now()}`,
        type: "PERCENTAGE_SPLIT",
        brandScope,
        groupId,
        weightShare: "Yüzdelik Matris",
        minAmount,
        maxAmount,
      })
      .returning();
    return NextResponse.json({ rule: inserted[0] });
  }

  return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");
  const id = parseInt(searchParams.get("id") ?? "", 10);
  if (!id) return NextResponse.json({ error: "Kayıt bulunamadı." }, { status: 404 });

  if (kind === "lock") {
    await db.delete(brandLocks).where(eq(brandLocks.id, id));
    return NextResponse.json({ ok: true });
  }
  if (kind === "rule") {
    await db.delete(distributionRules).where(eq(distributionRules.id, id));
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
}

export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  const kind = String(body?.kind ?? "");
  const id = parseInt(String(body?.id ?? ""), 10);
  const status = String(body?.status ?? "active");

  if (kind === "rule") {
    const updated = await db
      .update(distributionRules)
      .set({ status })
      .where(eq(distributionRules.id, id))
      .returning();
    return NextResponse.json({ rule: updated[0] });
  }
  return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
}
