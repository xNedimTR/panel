import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { staff } from "@/db/schema";
import { logAudit } from "@/lib/audit";

export const SELECT_FIELDS = {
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

function genPass(len = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const staffId = parseInt(id, 10);
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const target = (
    await db.select().from(staff).where(eq(staff.id, staffId)).limit(1)
  )[0];
  if (!target) {
    return NextResponse.json({ error: "Personel bulunamadı." }, { status: 404 });
  }
  if (target.role === "admin" && body.action !== "rescue") {
    return NextResponse.json(
      { error: "Kurucu (Owner) hesabı dokunulamaz." },
      { status: 400 }
    );
  }

  const actor = String(body.actor ?? "kurucu");
  const action = String(body.action ?? "status");

  // 1) Kurtarma bağlantısı / kodu üret
  if (action === "rescue") {
    const code = `RSC-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase()}`;
    await db
      .update(staff)
      .set({ recoveryCode: code })
      .where(eq(staff.id, staffId));
    await logAudit({
      actor,
      actorRole: "admin",
      action: "HESAP_KURTARMA",
      target: target.username,
      details: `${target.name} için kurtarma kodu üretildi.`,
    });
    return NextResponse.json({
      ok: true,
      recoveryCode: code,
      message: `${target.name} için kurtarma bağlantısı oluşturuldu.`,
    });
  }

  // 2) 2FA sıfırla
  if (action === "reset_2fa") {
    await db
      .update(staff)
      .set({ twoFactorEnabled: false })
      .where(eq(staff.id, staffId));
    await logAudit({
      actor,
      actorRole: "admin",
      action: "2FA_SIFIRLA",
      target: target.username,
      details: `${target.name} hesabının 2FA koruması kaldırıldı.`,
    });
    return NextResponse.json({
      ok: true,
      staff: {
        ...target,
        twoFactorEnabled: false,
      },
      message: `${target.name} hesabının 2FA koruması sıfırlandı.`,
    });
  }

  // 3) Şifre sıfırla — gerçekten yeni şifre yazar
  if (action === "reset_password") {
    const supplied = String(body.newPassword ?? "").trim();
    const newPassword = supplied.length >= 6 ? supplied : genPass();
    await db
      .update(staff)
      .set({ password: newPassword })
      .where(eq(staff.id, staffId));
    await logAudit({
      actor,
      actorRole: "admin",
      action: "SIFRE_SIFIRLA",
      target: target.username,
      details: `${target.name} hesabının şifresi yenilendi.`,
    });
    return NextResponse.json({
      ok: true,
      username: target.username,
      newPassword,
      message: `${target.name} hesabının yeni şifresi üretildi.`,
    });
  }

  // 4) Aktif / pasif
  if (action === "status" || typeof body.status === "string") {
    const status = String(body.status ?? "active");
    const updated = await db
      .update(staff)
      .set({ status })
      .where(eq(staff.id, staffId))
      .returning(SELECT_FIELDS);
    await logAudit({
      actor,
      actorRole: "admin",
      action: status === "active" ? "HESAP_AKTIF" : "HESAP_PASIF",
      target: target.username,
      details: `${target.name} hesabı ${status === "active" ? "aktif" : "pasif"} yapıldı.`,
    });
    return NextResponse.json({ staff: updated[0] });
  }

  return NextResponse.json({ error: "Geçersiz aksiyon." }, { status: 400 });
}
