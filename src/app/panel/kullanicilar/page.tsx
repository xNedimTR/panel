"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Users,
  Plus,
  ShieldPlus,
  Search,
  RefreshCw,
  KeyRound,
  Smartphone,
  LifeBuoy,
  Trash2,
  Lock,
} from "lucide-react";
import {
  Card,
  Spinner,
  EmptyState,
  Modal,
  Field,
  inputCls,
} from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { StaffMember, Group, SessionUser } from "@/lib/types";

const ROLE_BADGE: Record<string, string> = {
  admin: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  superadmin: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  merchant: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  worker: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
};
const ROLE_LABEL: Record<string, string> = {
  admin: "Kurucu (Owner)",
  superadmin: "Süper Admin",
  merchant: "SİTE / MERCHANT",
  worker: "WORKER",
};

function genPassword(len = 12) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789*#@!";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export default function UsersPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [rows, setRows] = useState<StaffMember[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [brands, setBrands] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  const [superOpen, setSuperOpen] = useState(false);
  const [siteOpen, setSiteOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);

  // Aksiyon sonuçları için küçük bilgi kutuları
  const [credentialResult, setCredentialResult] = useState<{
    title: string;
    username: string;
    password: string;
    extra?: string;
  } | null>(null);
  const [rescueResult, setRescueResult] = useState<{
    name: string;
    code: string;
  } | null>(null);

  const [superForm, setSuperForm] = useState({
    username: "",
    name: "",
    email: "",
    password: genPassword(),
  });
  const [siteForm, setSiteForm] = useState({
    name: "",
    depositCommission: "3.5",
    withdrawCommission: "1.0",
    webhookUrl: "",
    username: "",
    password: genPassword(),
  });
  const [groupForm, setGroupForm] = useState({
    name: "",
    dailyLimit: "500000",
    commissionRate: "2.0",
    depositQuota: "200000",
    username: "",
    password: genPassword(),
  });

  useEffect(() => {
    const u = getSession();
    setUser(u);
    if (u && u.role !== "admin") {
      router.replace("/panel/yatirimlar");
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function load() {
    try {
      const [sRes, gRes] = await Promise.all([
        fetch("/api/staff"),
        fetch("/api/groups"),
      ]);
      if (sRes.ok) {
        const s = await sRes.json();
        setRows(s.staff ?? []);
      }
      if (gRes.ok) {
        const g = await gRes.json();
        setGroups(g.groups ?? []);
        setBrands(g.brands ?? []);
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  }

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 4000);
  }

  async function staffAction(
    r: StaffMember,
    action: "status" | "reset_password" | "reset_2fa" | "rescue",
    extra: Record<string, unknown> = {}
  ) {
    setBusy(true);
    try {
      const nextStatus = r.status === "active" ? "passive" : "active";
      const res = await fetch(`/api/staff/${r.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          actor: user?.name ?? "kurucu",
          ...(action === "status" ? { status: nextStatus } : {}),
          ...extra,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (action === "reset_password") {
        setCredentialResult({
          title: `${r.name} — Yeni Giriş Bilgileri`,
          username: data.username,
          password: data.newPassword,
          extra: "Bu şifreyi kullanıcıya iletin. Eski şifre artık geçerli değildir.",
        });
      } else if (action === "rescue") {
        setRescueResult({ name: r.name, code: data.recoveryCode });
      } else {
        flash(data.message ?? `${r.name} ${nextStatus === "active" ? "aktif edildi" : "pasife alındı"}.`);
      }
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "İşlem başarısız.");
    } finally {
      setBusy(false);
    }
  }

  async function removeUser(r: StaffMember) {
    setBusy(true);
    try {
      const res = await fetch(`/api/staff?id=${r.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash(`${r.name} silindi.`);
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "İşlem başarısız.");
    } finally {
      setBusy(false);
    }
  }

  async function createSuper() {
    setBusy(true);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...superForm, role: "superadmin" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSuperOpen(false);
      setCredentialResult({
        title: `${data.staff.name} — Süper Admin Giriş Bilgileri`,
        username: data.staff.username,
        password: superForm.password,
        extra: "Süper Admin, kurucu ile aynı yetkilere sahiptir.",
      });
      setSuperForm({ username: "", name: "", email: "", password: genPassword() });
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Oluşturulamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function createSite() {
    setBusy(true);
    try {
      const res = await fetch("/api/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(siteForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSiteOpen(false);
      setCredentialResult({
        title: `${siteForm.name} — Site Yöneticisi Giriş Bilgileri`,
        username: siteForm.username,
        password: siteForm.password,
        extra: `API Key: ${data.apiKey} • API Secret: ${data.apiSecret}`,
      });
      setSiteForm({
        name: "",
        depositCommission: "3.5",
        withdrawCommission: "1.0",
        webhookUrl: "",
        username: "",
        password: genPassword(),
      });
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Oluşturulamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function createGroup() {
    setBusy(true);
    try {
      const gRes = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: groupForm.name,
          commissionRate: groupForm.commissionRate,
          dailyLimit: groupForm.dailyLimit,
          depositQuota: groupForm.depositQuota,
          actor: user?.name ?? "kurucu",
        }),
      });
      const gData = await gRes.json();
      if (!gRes.ok) throw new Error(gData.error ?? "Grup oluşturulamadı.");
      const sRes = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: groupForm.username,
          username: groupForm.username,
          password: groupForm.password,
          role: "worker",
          groupId: gData.group.id,
          department: groupForm.name,
        }),
      });
      const sData = await sRes.json();
      if (!sRes.ok) {
        // Group created but worker failed — still surface credentials problem clearly
        throw new Error(
          `Grup oluşturuldu fakat çalışan hesabı oluşturulamadı: ${
            sData.error ?? "bilinmeyen hata"
          }`
        );
      }
      setGroupOpen(false);
      setCredentialResult({
        title: `"${gData.group.name}" Grubu — Giriş Bilgileri`,
        username: sData.staff.username,
        password: groupForm.password,
        extra: `Bu bilgilerle Giriş yapabilirsiniz. Kullanıcı adı büyük/küçük harfe duyarsızdır. Bağlı grup: ${gData.group.name}`,
      });
      setGroupForm({
        name: "",
        dailyLimit: "500000",
        commissionRate: "2.0",
        depositQuota: "200000",
        username: "",
        password: genPassword(),
      });
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Oluşturulamadı.");
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    const s = q.toLowerCase();
    return rows.filter(
      (r) =>
        !s ||
        r.name.toLowerCase().includes(s) ||
        r.username.toLowerCase().includes(s) ||
        r.email.toLowerCase().includes(s) ||
        (r.groupName ?? "").toLowerCase().includes(s) ||
        (ROLE_LABEL[r.role] ?? r.role).toLowerCase().includes(s)
    );
  }, [rows, q]);

  if (loading) return <Spinner label="Kullanıcılar yükleniyor..." />;

  return (
    <div>
      {toast && (
        <div className="fade-in mb-4 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-3 text-sm text-[#14d99a]">
          {toast}
        </div>
      )}

      <div className="mb-5 grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-wrap items-center gap-4 p-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300">
            <Building2 size={20} />
          </div>
          <div className="min-w-[200px] flex-1">
            <h3 className="text-sm font-bold text-white">Yeni Site / Marka Ekle</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Yeni bahis/e-ticaret sitesi entegrasyonu oluşturun, benzersiz API Key &amp; Secret
              üretin ve site yöneticisini yetkilendirin.
            </p>
          </div>
          <button
            onClick={() => setSiteOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-500"
          >
            <Plus size={15} /> Site Ekle
          </button>
        </Card>

        <Card className="flex flex-wrap items-center gap-4 p-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#14d99a]/10 text-[#14d99a]">
            <Users size={20} />
          </div>
          <div className="min-w-[200px] flex-1">
            <h3 className="text-sm font-bold text-white">Yeni Alt Grup &amp; Worker Ekle</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Havale toplayacak yeni alt ödeme ekibi açın, günlük kota belirleyin ve ilk operasyon
              çalışanını gruba bağlayın.
            </p>
          </div>
          <button
            onClick={() => setGroupOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#14d99a] px-4 py-2.5 text-sm font-bold text-[#06281c] hover:bg-[#2ee7ad]"
          >
            <Plus size={15} /> Grup &amp; Worker Ekle
          </button>
        </Card>
      </div>

      {groups.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#1a2740] bg-[#0e1628]/80 px-4 py-3">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Kayıtlı Gruplar ({groups.length}):
          </span>
          {groups.map((g) => (
            <span
              key={g.id}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                g.status === "active"
                  ? "border-[#14d99a]/30 bg-[#14d99a]/10 text-[#14d99a]"
                  : "border-slate-700 bg-slate-800/60 text-slate-400"
              }`}
            >
              {g.name}
              <span className="text-[10px] opacity-75">%{g.commissionRate}</span>
            </span>
          ))}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#1a2740] px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
            <Lock size={18} />
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              Merkezi Kullanıcı &amp; Alt Panel Yönetimi
              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                {rows.length} Kullanıcı
              </span>
            </h2>
            <p className="text-[11px] text-slate-500">
              Tüm sistem rolleri, aktiflik durumları ve güvenlik aksiyonları
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSuperOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-500"
            >
              <ShieldPlus size={14} /> Yeni Süper Admin Oluştur
            </button>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Kullanıcı adı, rol veya kurum ara..."
                className="w-64 rounded-xl border border-[#243354] bg-[#0b1220] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#14d99a]/40"
              />
            </div>
            <button
              onClick={() => load()}
              className="flex items-center gap-1.5 rounded-xl border border-[#243354] bg-[#10192c] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
            >
              <RefreshCw size={13} /> Yenile
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1150px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Kullanıcı</th>
                <th className="px-5 py-3">Sistem Rolü</th>
                <th className="px-5 py-3">Bağlı Kuruluş / Alt Panel</th>
                <th className="px-5 py-3">Hesap Durumu</th>
                <th className="px-5 py-3">Son Giriş IP &amp; Zaman</th>
                <th className="px-5 py-3 text-right">Güvenlik &amp; Yönetim</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const isOwner = r.role === "admin";
                return (
                  <tr key={r.id} className="border-b border-[#1a2740]/70 hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-100">{r.name}</p>
                      <p className="text-[11px] text-slate-500">{r.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                          ROLE_BADGE[r.role] ?? ROLE_BADGE.worker
                        }`}
                      >
                        {isOwner && <Lock size={10} />}
                        {ROLE_LABEL[r.role] ?? r.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-300">
                      {isOwner ? "—" : (r.groupName ?? "—")}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          r.status === "active"
                            ? "bg-[#14d99a]/15 text-[#14d99a]"
                            : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {r.status === "active" ? "● AKTİF" : "○ PASİF"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-xs tabular-nums text-slate-300">
                        {r.lastLoginIp || "—"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {r.lastLoginAt ? formatDateTime(r.lastLoginAt) : "—"}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      {isOwner ? (
                        <div className="flex justify-end">
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] font-bold text-amber-300">
                            <Lock size={11} /> Dokunulamaz Kurucu
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Action icon={LifeBuoy} label="Kurtar" onClick={() => staffAction(r, "rescue")} />
                          <Action icon={Smartphone} label="2FA Sıfırla" onClick={() => staffAction(r, "reset_2fa")} />
                          <Action icon={KeyRound} label="Şifre Sıfırla" onClick={() => staffAction(r, "reset_password")} />
                          <button
                            disabled={busy}
                            onClick={() => staffAction(r, "status")}
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold disabled:opacity-40 ${
                              r.status === "active"
                                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                                : "border-[#14d99a]/40 bg-[#14d99a]/10 text-[#14d99a]"
                            }`}
                          >
                            {r.status === "active" ? "Pasife Al" : "Aktif Et"}
                          </button>
                          <button
                            disabled={busy}
                            onClick={() => removeUser(r)}
                            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 disabled:opacity-40"
                          >
                            <Trash2 size={11} className="inline" /> Sil
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && <EmptyState text="Kullanıcı bulunamadı." />}
        </div>
      </Card>

      {/* Süper Admin modalı */}
      <Modal open={superOpen} onClose={() => setSuperOpen(false)} title="Yeni Süper Admin Oluştur">
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-violet-500/25 bg-violet-500/5 p-3">
          <ShieldPlus size={18} className="mt-0.5 text-violet-300" />
          <div>
            <p className="text-sm font-bold text-violet-200">
              Yeni Süper Admin Oluştur <span className="ml-1 text-[10px] text-violet-400">KURUCU</span>
            </p>
            <p className="text-xs text-slate-500">Tam yetkili yeni bir Süper Admin hesabı açar.</p>
          </div>
        </div>
        <div className="space-y-4">
          <Field label="Kullanıcı Adı *">
            <input value={superForm.username} onChange={(e) => setSuperForm({ ...superForm, username: e.target.value })} className={inputCls} placeholder="admin_ahmet" />
          </Field>
          <Field label="Ad Soyad">
            <input value={superForm.name} onChange={(e) => setSuperForm({ ...superForm, name: e.target.value })} className={inputCls} placeholder="Ahmet Yılmaz" />
          </Field>
          <Field label="E-posta Adresi">
            <input value={superForm.email} onChange={(e) => setSuperForm({ ...superForm, email: e.target.value })} className={inputCls} placeholder="ahmet@primevpay.internal" />
          </Field>
          <Field label="Başlangıç Şifresi *">
            <div className="flex gap-2">
              <input value={superForm.password} onChange={(e) => setSuperForm({ ...superForm, password: e.target.value })} className={inputCls} />
              <button
                onClick={() => setSuperForm({ ...superForm, password: genPassword() })}
                className="whitespace-nowrap rounded-xl border border-[#243354] px-3 text-xs text-slate-300 hover:text-white"
              >
                Güçlü Şifre Üret
              </button>
            </div>
          </Field>
          <div className="flex items-start gap-2 rounded-xl bg-[#0b1220] px-4 py-3 text-xs leading-relaxed text-slate-500">
            <Smartphone size={15} className="mt-0.5 shrink-0 text-slate-400" />
            <p>
              <span className="font-semibold text-slate-300">
                İsteğe bağlı Google Authenticator (TOTP):
              </span>{" "}
              Oluşturulan Süper Admin, isterse Güvenlik ayarlarından Google Authenticator
              (RFC 6238 TOTP) 2FA&apos;sını açabilir.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setSuperOpen(false)} className="rounded-xl border border-[#243354] px-4 py-2 text-sm text-slate-300">
              Vazgeç
            </button>
            <button
              disabled={busy || !superForm.username || superForm.password.length < 6}
              onClick={createSuper}
              className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
            >
              <ShieldPlus size={15} /> Süper Admini Oluştur
            </button>
          </div>
        </div>
      </Modal>

      {/* Site ekleme modalı */}
      <Modal open={siteOpen} onClose={() => setSiteOpen(false)} title="Yeni Site / Marka Entegrasyonu" wide>
        <div className="space-y-4">
          <Field label="Marka / Site Adı *">
            <input value={siteForm.name} onChange={(e) => setSiteForm({ ...siteForm, name: e.target.value })} className={inputCls} placeholder="Örn: RoyalCasino VIP" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Yatırım Komisyonu (%) *">
              <input value={siteForm.depositCommission} onChange={(e) => setSiteForm({ ...siteForm, depositCommission: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Çekim Komisyonu (%) *">
              <input value={siteForm.withdrawCommission} onChange={(e) => setSiteForm({ ...siteForm, withdrawCommission: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Webhook Bildirim URL'i">
            <input value={siteForm.webhookUrl} onChange={(e) => setSiteForm({ ...siteForm, webhookUrl: e.target.value })} className={inputCls} placeholder="https://api.siteniz.com/primevpay/webhook" />
          </Field>
          <div className="rounded-xl border border-[#243354] bg-[#0b1220] p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-400">
              İlk Site Yöneticisi Bilgileri (BRAND_USER)
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Kullanıcı Adı *">
                <input value={siteForm.username} onChange={(e) => setSiteForm({ ...siteForm, username: e.target.value })} className={inputCls} placeholder="royal_admin" />
              </Field>
              <Field label="Giriş Şifresi *">
                <input value={siteForm.password} onChange={(e) => setSiteForm({ ...siteForm, password: e.target.value })} className={inputCls} />
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setSiteOpen(false)} className="rounded-xl border border-[#243354] px-4 py-2 text-sm text-slate-300">
              Vazgeç
            </button>
            <button
              disabled={busy || !siteForm.name || !siteForm.username || siteForm.password.length < 6}
              onClick={createSite}
              className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
            >
              Kaydet &amp; API Anahtarlarını Üret
            </button>
          </div>
        </div>
      </Modal>

      {/* Grup & Worker modalı */}
      <Modal open={groupOpen} onClose={() => setGroupOpen(false)} title="Yeni Alt Grup & Operasyon Çalışanı" wide>
        <div className="space-y-4">
          <Field label="Alt Grup / Ekip Adı *">
            <input value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} className={inputCls} placeholder="Örn: Grup Yıldız (FAST Ekibi)" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Günlük İşlem Limiti (₺) *">
              <input value={groupForm.dailyLimit} onChange={(e) => setGroupForm({ ...groupForm, dailyLimit: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Komisyon Oranı (%) *">
              <input value={groupForm.commissionRate} onChange={(e) => setGroupForm({ ...groupForm, commissionRate: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Başlangıç Yatırım Kotası (₺) *">
            <input value={groupForm.depositQuota} onChange={(e) => setGroupForm({ ...groupForm, depositQuota: e.target.value })} className={inputCls} placeholder="Örn: 200000" />
          </Field>
          <p className="rounded-xl bg-[#0b1220] px-4 py-3 text-xs leading-relaxed text-slate-500">
            Grup önce bu tutar kadar yatırım alır. Ödediği çekim toplamı bu tutarı geçtikçe kotası
            büyür; kotaya biterse yatırım almaz.
          </p>
          <div className="rounded-xl border border-[#243354] bg-[#0b1220] p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-[#14d99a]">
              İlk Operasyon Çalışanı (SUBGROUP_WORKER)
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Çalışan Kullanıcı Adı *">
                <input value={groupForm.username} onChange={(e) => setGroupForm({ ...groupForm, username: e.target.value })} className={inputCls} placeholder="yildiz_worker1" />
              </Field>
              <Field label="Giriş Şifresi *">
                <input value={groupForm.password} onChange={(e) => setGroupForm({ ...groupForm, password: e.target.value })} className={inputCls} />
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setGroupOpen(false)} className="rounded-xl border border-[#243354] px-4 py-2 text-sm text-slate-300">
              Vazgeç
            </button>
            <button
              disabled={busy || !groupForm.name || !groupForm.username || groupForm.password.length < 6}
              onClick={createGroup}
              className="rounded-xl bg-[#14d99a] px-4 py-2 text-sm font-bold text-[#06281c] disabled:opacity-40"
            >
              Kaydet &amp; Ekibi Başlat
            </button>
          </div>
        </div>
      </Modal>

      {/* Oluşturma / Şifre Sıfırlama — Giriş Bilgileri */}
      <Modal
        open={!!credentialResult}
        onClose={() => setCredentialResult(null)}
        title={credentialResult?.title ?? ""}
      >
        {credentialResult && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-2.5 text-xs font-semibold text-[#14d99a]">
              Giriş bilgileri oluşturuldu. Lütfen kopyalayıp güvenli yere kaydedin.
            </div>
            <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Kullanıcı adı
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <p className="font-mono text-sm font-bold text-white">
                  {credentialResult.username}
                </p>
                <button
                  onClick={() => navigator.clipboard?.writeText(credentialResult.username)}
                  className="rounded-lg border border-[#243354] px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                >
                  Kopyala
                </button>
              </div>
            </div>
            <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Şifre
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <p className="break-all font-mono text-sm font-bold text-amber-300">
                  {credentialResult.password}
                </p>
                <button
                  onClick={() => navigator.clipboard?.writeText(credentialResult.password)}
                  className="rounded-lg border border-[#243354] px-2 py-1 text-[11px] text-slate-300 hover:text-white"
                >
                  Kopyala
                </button>
              </div>
            </div>
            {credentialResult.extra && (
              <p className="text-xs leading-relaxed text-slate-500">
                {credentialResult.extra}
              </p>
            )}
            <button
              onClick={() => setCredentialResult(null)}
              className="w-full rounded-xl bg-[#14d99a] py-2.5 text-sm font-bold text-[#06281c]"
            >
              Tamam
            </button>
          </div>
        )}
      </Modal>

      {/* Kurtarma kodu */}
      <Modal
        open={!!rescueResult}
        onClose={() => setRescueResult(null)}
        title="Hesap Kurtarma Bağlantısı"
      >
        {rescueResult && (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">
              <span className="font-bold text-white">{rescueResult.name}</span> için tek kullanımlık
              kurtarma kodu oluşturuldu. Bu kod ile hesaba erişim yeniden sağlanabilir.
            </p>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
              <p className="font-mono text-sm font-bold text-amber-300">
                {rescueResult.code}
              </p>
            </div>
            <button
              onClick={() => setRescueResult(null)}
              className="w-full rounded-xl bg-[#14d99a] py-2.5 text-sm font-bold text-[#06281c]"
            >
              Tamam
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Action({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof KeyRound;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1 rounded-lg border border-[#243354] bg-[#10192c] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white"
    >
      <Icon size={11} /> {label}
    </button>
  );
}
