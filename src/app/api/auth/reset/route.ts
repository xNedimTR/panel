import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { passwordResets } from "@/db/schema";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const identifier = String(body?.identifier ?? "").trim();
  const note = String(body?.note ?? "").trim();
  if (!identifier) {
    return NextResponse.json(
      { error: "Kullanıcı adı veya e-posta zorunludur." },
      { status: 400 }
    );
  }
  await db.insert(passwordResets).values({ identifier, note });
  return NextResponse.json({
    ok: true,
    message: "Yetkililer en kısa sürede sizlere dönüş sağlayacaktır.",
  });
}

export async function GET() {
  const rows = await db
    .select()
    .from(passwordResets)
    .orderBy(desc(passwordResets.createdAt))
    .limit(50);
  return NextResponse.json({ requests: rows });
}
