import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { deposits, withdrawals } from "@/db/schema";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const orderId = String(searchParams.get("orderId") ?? "").trim();
  if (!orderId) {
    return NextResponse.json({ error: "orderId parametresi zorunludur." }, { status: 400 });
  }
  const dep = (await db.select().from(deposits).where(eq(deposits.orderId, orderId)).limit(1))[0];
  if (dep) {
    return NextResponse.json({
      type: "deposit",
      orderId: dep.orderId,
      amount: dep.amount,
      status: dep.status,
      processedAt: dep.processedAt,
    });
  }
  const wd = (await db.select().from(withdrawals).where(eq(withdrawals.orderId, orderId)).limit(1))[0];
  if (wd) {
    return NextResponse.json({
      type: "withdrawal",
      orderId: wd.orderId,
      amount: wd.amount,
      status: wd.status,
      dekontAttached: wd.dekontAttached,
      processedAt: wd.processedAt,
    });
  }
  return NextResponse.json({ error: "Sipariş bulunamadı." }, { status: 404 });
}
