import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";

export async function getSetting(key: string, fallback = "0"): Promise<string> {
  const rows = await db
    .select()
    .from(settings)
    .where(eq(settings.key, key))
    .limit(1);
  return rows[0]?.value ?? fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const existing = await db
    .select()
    .from(settings)
    .where(eq(settings.key, key))
    .limit(1);
  if (existing.length > 0) {
    await db
      .update(settings)
      .set({ value })
      .where(eq(settings.key, key));
  } else {
    await db.insert(settings).values({ key, value });
  }
}

export async function getPoolBalance(): Promise<number> {
  return parseInt(await getSetting("pool_balance", "0"), 10) || 0;
}

export async function adjustPool(delta: number): Promise<number> {
  const current = await getPoolBalance();
  const next = current + delta;
  await setSetting("pool_balance", String(next));
  return next;
}

export async function getPoolTarget(): Promise<number> {
  return parseInt(await getSetting("pool_target", "750000"), 10) || 750000;
}
