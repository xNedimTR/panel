import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { staff } from "@/db/schema";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const identifier = String(body?.email ?? body?.identifier ?? "")
    .trim()
    .toLowerCase();
  const password = String(body?.password ?? "").trim();

  if (!identifier || !password) {
    return NextResponse.json(
      { error: "Kullanıcı adı / e-posta ve şifre zorunludur." },
      { status: 400 }
    );
  }

  // Kullanıcı adı ve e-posta büyük/küçük harf fark etmeksizin eşleşir.
  const rows = await db
    .select()
    .from(staff)
    .where(
      sql`lower(${staff.username}) = ${identifier} OR lower(${staff.email}) = ${identifier}`
    )
    .limit(1);
  const user = rows[0];

  if (!user || String(user.password).trim() !== password) {
    return NextResponse.json(
      { error: "Kullanıcı adı veya şifre hatalı." },
      { status: 401 }
    );
  }
  if (user.status !== "active") {
    return NextResponse.json(
      { error: "Bu hesap pasif durumda. Kurucu ile görüşün." },
      { status: 403 }
    );
  }

  await db
    .update(staff)
    .set({ lastLoginAt: new Date() })
    .where(sql`${staff.id} = ${user.id}`);

  const isFullAccess = user.role === "admin" || user.role === "superadmin";
  const roleLabel =
    user.role === "admin"
      ? "Kurucu (Owner)"
      : user.role === "superadmin"
        ? "Süper Admin"
        : user.role === "merchant"
          ? "Site / Merchant"
          : "Operasyon Çalışanı";

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: isFullAccess ? "admin" : "employee",
      roleLabel,
      department: user.department,
      groupId: user.groupId ?? null,
    },
  });
}
