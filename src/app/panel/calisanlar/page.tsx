"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  UserPlus,
  Crown,
  Briefcase,
  ShieldCheck,
  ArrowDownCircle,
  Wallet,
  Scale,
  LayoutDashboard,
  Ban,
  UserCheck,
} from "lucide-react";
import {
  Card,
  Badge,
  Spinner,
  EmptyState,
  PageHeader,
  Modal,
} from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { StaffMember } from "@/lib/types";

export default function StaffPage() {
  const router = useRouter();
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState("Finans");

  useEffect(() => {
    const u = getSession();
    if (u && u.role !== "admin") {
      router.replace("/panel");
      return;
    }
    load();
  }, [router]);

  function load() {
    fetch("/api/staff")
      .then((r) => r.json())
      .then((d) => setMembers(d.staff ?? []))
      .catch(() => null)
      .finally(() => setLoading(false));
  }

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  async function addMember() {
    setSaving(true);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, department }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Eklenemedi.");
      setMembers((prev) => [data.staff, ...prev]);
      setModal(false);
      setName("");
      setEmail("");
      setPassword("");
      setDepartment("Finans");
      flash("Yeni çalışan eklendi. Çalışan, finans modüllerine erişebilir.");
    } catch (e) {
      flash(e instanceof Error ? e.message : "Hata oluştu.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(m: StaffMember) {
    const next = m.status === "active" ? "passive" : "active";
    const res = await fetch(`/api/staff/${m.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    const data = await res.json();
    if (res.ok) {
      setMembers((prev) => prev.map((x) => (x.id === m.id ? data.staff : x)));
      flash(`${m.name} ${next === "active" ? "aktif edildi" : "pasife alındı"}.`);
    } else {
      flash(data.error ?? "İşlem başarısız.");
    }
  }

  if (loading) return <Spinner label="Çalışanlar yükleniyor..." />;

  return (
    <div>
      <PageHeader
        title="Çalışanlar"
        description="Panel kullanıcılarını ve yetki seviyelerini yönetin. Çalışanlar yalnızca finans modüllerine erişir."
      >
        <button
          onClick={() => setModal(true)}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
        >
          <UserPlus size={16} /> Çalışan Ekle
        </button>
      </PageHeader>

      {toast && (
        <div className="slide-in mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
          {toast}
        </div>
      )}

      {/* Yetki matrisi */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="border-amber-500/20 p-5">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-amber-500/10 p-2 text-amber-400">
              <Crown size={18} />
            </div>
            <h3 className="text-sm font-bold text-zinc-100">Yönetici (Site Sahibi)</h3>
          </div>
          <ul className="mt-4 space-y-2 text-sm text-zinc-400">
            {[
              "Tüm finansal özet ve kârlılık raporları",
              "Oyuncu bazlı kazanma ihtimali düzenleme",
              "Oyun RTP ve kazanma/kaybetme oranları",
              "Çekim havuzuna fon ekleme ve hedef belirleme",
              "Çalışan ekleme / pasife alma",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-amber-400" />
                {t}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-emerald-500/10 p-2 text-emerald-400">
              <Briefcase size={18} />
            </div>
            <h3 className="text-sm font-bold text-zinc-100">Çalışan (Finans)</h3>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {[
              { icon: LayoutDashboard, l: "Genel Bakış (finans özeti)" },
              { icon: ArrowDownCircle, l: "Gelen Yatırımlar" },
              { icon: Wallet, l: "Çekim Havuzu & Çekimler" },
              { icon: Scale, l: "Mutabakat" },
            ].map((t) => (
              <span
                key={t.l}
                className="flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800/60 px-3 py-1.5 text-xs font-medium text-zinc-300"
              >
                <t.icon size={13} className="text-emerald-400" /> {t.l}
              </span>
            ))}
          </div>
          <p className="mt-4 text-sm leading-relaxed text-zinc-500">
            Çalışanlar oyuncu oranlarına, oyun ayarlarına ve diğer çalışanların
            bilgilerine erişemez. Yaptıkları her onay/red işlemi isimleriyle
            kayıt altına alınır.
          </p>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3 font-semibold">Personel</th>
                <th className="px-5 py-3 font-semibold">Rol</th>
                <th className="px-5 py-3 font-semibold">Departman</th>
                <th className="px-5 py-3 font-semibold">Son Giriş</th>
                <th className="px-5 py-3 font-semibold">Durum</th>
                <th className="px-5 py-3 text-right font-semibold">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {members.map((m) => (
                <tr key={m.id} className="transition hover:bg-zinc-800/30">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${
                          m.role === "admin"
                            ? "bg-amber-500/15 text-amber-400"
                            : "bg-emerald-500/15 text-emerald-400"
                        }`}
                      >
                        {m.role === "admin" ? <Crown size={15} /> : <Briefcase size={15} />}
                      </div>
                      <div>
                        <p className="font-semibold text-zinc-100">{m.name}</p>
                        <p className="text-xs text-zinc-500">{m.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`text-sm font-semibold ${
                        m.role === "admin" ? "text-amber-400" : "text-zinc-300"
                      }`}
                    >
                      {m.role === "admin" ? "Yönetici" : "Çalışan"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-zinc-400">{m.department}</td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-zinc-400">
                    {m.lastLoginAt ? formatDateTime(m.lastLoginAt) : "Hiç giriş yapmadı"}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge status={m.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {m.role !== "admin" &&
                      (m.status === "active" ? (
                        <button
                          onClick={() => toggleStatus(m)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-rose-500/50 hover:text-rose-400"
                        >
                          <Ban size={13} /> Pasife Al
                        </button>
                      ) : (
                        <button
                          onClick={() => toggleStatus(m)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
                        >
                          <UserCheck size={13} /> Aktif Et
                        </button>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {members.length === 0 && <EmptyState text="Personel bulunamadı." />}
        </div>
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title="Yeni Çalışan Ekle">
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Ad Soyad
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: Ayşe Kaya"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-emerald-500/60"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
              E-posta (giriş için)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@betpanel.com"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-emerald-500/60"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Şifre (en az 6 karakter)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-emerald-500/60"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Departman
            </label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
            >
              <option>Finans</option>
              <option>Finans / Canlı Destek</option>
              <option>Muhasebe</option>
              <option>Müşteri Temsilcisi</option>
            </select>
          </div>
          <p className="rounded-xl bg-zinc-950 px-4 py-3 text-xs leading-relaxed text-zinc-500">
            Yeni çalışan varsayılan olarak <span className="font-semibold text-zinc-300">Çalışan</span>{" "}
            rolüyle eklenir: yatırımlar, çekim havuzu, çekimler ve mutabakat
            modüllerine erişir; oran ve oyuncu ayarlarını göremez.
          </p>
          <div className="flex justify-end gap-2.5">
            <button
              onClick={() => setModal(false)}
              className="rounded-xl border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-300 transition hover:bg-zinc-800"
            >
              Vazgeç
            </button>
            <button
              onClick={addMember}
              disabled={saving || !name || !email || password.length < 6}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Ekleniyor..." : "Çalışanı Ekle"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
