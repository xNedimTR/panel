import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { players } from "@/db/schema";

export async function GET() {
  const rows = await db
    .select()
    .from(players)
    .orderBy(desc(players.balance));
  return NextResponse.json({ players: rows });
}
