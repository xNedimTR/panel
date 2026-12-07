import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { staff, groups } from "@/db/schema";
import { logAudit } from "@/lib/audit";

const SELECT_FIELDS = {
  id: staff.id,
  name: staff.name,
  username: staff.username,
  email: staff.email,
  role: staff.role,
  department: staff.department,
  groupId: staff.groupId,
  status: staff.status,
  twoFactorEnabled: staff.twoFactorEnabled,
  recoveryCode: staff.recoveryCode,
  lastLoginIp: staff.lastLoginIp,
  lastLoginAt: staff.lastLoginAt,
  createdAt: staff.createdAt,
};

export async function GET() {
  const [rows, g] = await Promise.all([
    db.select(SELECT_FIELDS).from(staff).orderBy(desc(staff.createdAt)),
    db.select().from(groups),
  ]);
  return NextResponse.json({
    staff: rows.map((r) => ({
      ...r,
      groupName: r.groupId
        ? (g.find((x) => x.id === r.groupId)?.name ?? "—")
        : r.department,
    })),
  });
}

// role: superadmin | merchant | worker
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  const username = String(body?.username ?? "")
    .trim()
    .toLowerCase();
  const email = String(body?.email ?? "")
    .trim()
    .toLowerCase();
  const password = String(body?.password ?? "").trim();
  const role = String(body?.role ?? "worker");
  const groupId = body?.groupId ? parseInt(String(body.groupId), 10) : null;
  const department = String(body?.department ?? "").trim();

  if (!username || password.length < 6) {
    return NextResponse.json(
      { error: "Kullanıcı adı ve en az 6 karakterli şifre zorunludur." },
      { status: 400 }
    );
  }
  if (role === "superadmin" && (!name || !email)) {
    return NextResponse.json(
      { error: "Süper Admin için ad soyad ve e-posta zorunludur." },
      { status: 400 }
    );
  }

  // Group id validity check — don't create orphan users.
  if (groupId) {
    const grp = (await db.select().from(groups).where(eq(groups.id, groupId)).limit(1))[0];
    if (!grp) {
      return NextResponse.json({ error: "Seçilen grup bulunamadı." }, { status: 400 });
    }
  }

  try {
    const inserted = await db
      .insert(staff)
      .values({
        name: name || username,
        username,
        email: email || `${username}@primevpay.internal`,
        password,
        role,
        groupId,
        department: department || (groupId ? "Operasyon" : "Merkez"),
        status: "active",
      })
      .returning(SELECT_FIELDS);

    await logAudit({
      actor: String(body?.actor ?? "kurucu"),
      actorRole: "admin",
      action: "KULLANICI_OLUSTUR",
      target: username,
      details: `${name || username} hesabı oluşturuldu (rol: ${role}, grup: ${groupId ?? "—"}).`,
    });

    return NextResponse.json({
      staff: {
        ...inserted[0],
        groupName: await gName(inserted[0].groupId),
      },
    });
  } catch (e) {
    console.error("staff create error:", e);
    return NextResponse.json(
      { error: "Bu kullanıcı adı veya e-posta zaten kayıtlı." },
      { status: 409 }
    );
  }
}

async function gName(groupId: number | null) {
  if (!groupId) return null;
  const row = (await db.select().from(groups).where(eq(groups.id, groupId)).limit(1))[0];
  return row?.name ?? "—";
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = parseInt(searchParams.get("id") ?? "", 10);
  const actor = searchParams.get("actor") ?? "kurucu";
  if (!id) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  const target = (await db.select().from(staff).where(eq(staff.id, id)).limit(1))[0];
  if (!target) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  if (target.role === "admin") {
    return NextResponse.json({ error: "Kurucu (Owner) silinemez." }, { status: 400 });
  }
  await db.delete(staff).where(eq(staff.id, id));
  await logAudit({
    actor,
    actorRole: "admin",
    action: "KULLANICI_SIL",
    target: target.username,
    details: `${target.name} silindi.`,
  });
  return NextResponse.json({ ok: true });
}
