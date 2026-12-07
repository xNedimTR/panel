import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { games } from "@/db/schema";

export async function GET() {
  const rows = await db.select().from(games).orderBy(asc(games.id));
  return NextResponse.json({ games: rows });
}
