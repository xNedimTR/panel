"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, ShieldAlert, Ban } from "lucide-react";
import {
  Card,
  Spinner,
  EmptyState,
  Modal,
  Field,
  inputCls,
} from "@/components/ui";
import { getSession } from "@/lib/session";
import type { BlacklistEntry, SessionUser } from "@/lib/types";

export default function BlacklistPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [items, setItems] = useState<BlacklistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<BlacklistEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const [form, setForm] = useState({
    ruleType: "IP",
    value: "",
    playerName: "",
    reason: "",
  });

  useEffect(() => {
    const u = getSession();
    setUser(u);
    if (u && u.role !== "admin") {
      router.replace("/panel/yatirimlar");
      return;
    }
    load();
  }, [router]);

  function load() {
    fetch("/api/security/blacklist")
      .then((r) => r.json())
      .then((d) => setItems(d.items ?? []))
      .catch(() => null)
      .finally(() => setLoading(false));
  }

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 4000);
  }

  async function addItem() {
    setBusy(true);
    try {
      const res = await fetch("/api/security/blacklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "single",
          ...form,
          addedBy: user?.name ?? "kurucu",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAddOpen(false);
      setForm({ ruleType: "IP", value: "", playerName: "", reason: "" });
      flash("Kara liste kaydı eklendi.");
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Eklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/security/blacklist?id=${removeTarget.id}&actor=${encodeURIComponent(
          user?.name ?? "kurucu"
        )}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Kaldırılamadı.");
      flash(`${removeTarget.value} kara listeden kaldırıldı.`);
      setRemoveTarget(null);
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Hata oluştu.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Kara liste yükleniyor..." />;

  return (
    <div>
      {toast && (
        <div className="fade-in mb-4 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-3 text-sm text-[#14d99a]">
          {toast}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Kara Liste Masası</h1>
          <p className="mt-1 text-sm text-slate-500">
            Şüpheli hesapları, dolandırıcılık bildirimli IBAN ve telefon numaralarını yönetin.
          </p>
        </div>
        <button
          onClick={() => setAddOpen(true)}
          className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-500"
        >
          <Plus size={15} /> Yeni Kara Liste Ekle
        </button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Kural Tipi</th>
                <th className="px-5 py-3">Engellenen Değer</th>
                <th className="px-5 py-3">Yasaklanan Üye &amp; Gerekçe</th>
                <th className="px-5 py-3">Tarih</th>
                <th className="px-5 py-3 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className="border-b border-[#1a2740]/70 hover:bg-white/[0.02]">
                  <td className="px-5 py-3.5 font-mono text-xs font-bold text-rose-400">
                    {it.ruleType}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs font-semibold text-white">
                    {it.value}
                  </td>
                  <td className="px-5 py-3.5">
                    {it.playerName && (
                      <span className="mr-2 rounded bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                        {it.playerName}
                      </span>
                    )}
                    <span className="text-xs text-slate-400">{it.reason}</span>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-xs tabular-nums text-slate-400">
                    {new Date(it.createdAt).toISOString().slice(0, 10)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => setRemoveTarget(it)}
                      className="rounded-lg border border-[#243354] bg-[#10192c] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-[#14d99a]/40 hover:text-white"
                    >
                      Kaldır
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {items.length === 0 && <EmptyState text="Kara listede kayıt bulunmuyor." />}
        </div>
      </Card>

      {/* Kaldır Onay Modalı */}
      <Modal
        open={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        title="Engellemeyi Kaldırma Onayı"
      >
        {removeTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
              <ShieldAlert size={20} className="mt-0.5 shrink-0 text-amber-400" />
              <div>
                <p className="text-sm font-bold text-white">
                  Bu üyenin engellenmesinin kaldırılmasını onaylıyor musunuz?
                </p>
                <p className="mt-1 text-xs text-slate-300">
                  Engel kaldırıldığında üye yeniden işlem ve yatırım yapabilecektir.
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-[#1a2740] bg-[#0b1220] p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Yasaklanan Üye:</span>
                <span className="font-bold text-white">{removeTarget.playerName || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kural Tipi / Değer:</span>
                <span className="font-mono font-bold text-rose-300">
                  {removeTarget.ruleType} • {removeTarget.value}
                </span>
              </div>
              <div className="border-t border-[#1a2740] pt-2">
                <p className="text-[11px] font-semibold text-rose-300">
                  Bu sebepten engellenmiştir:
                </p>
                <p className="mt-1 leading-relaxed text-slate-200">{removeTarget.reason}</p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRemoveTarget(null)}
                className="rounded-xl border border-[#243354] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Vazgeç
              </button>
              <button
                disabled={busy}
                onClick={confirmRemove}
                className="rounded-xl bg-[#14d99a] px-4 py-2 text-xs font-bold text-[#06281c] hover:bg-[#2ee7ad] disabled:opacity-40"
              >
                Evet, Engeli Kaldır
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Yeni Kara Liste Ekle Modalı */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Yeni Kara Liste Ekle">
        <div className="space-y-4">
          <Field label="Kural Tipi">
            <select
              value={form.ruleType}
              onChange={(e) => setForm({ ...form, ruleType: e.target.value })}
              className={inputCls}
            >
              <option value="IP">IP Adresi</option>
              <option value="IBAN">IBAN</option>
              <option value="USERNAME">Kullanıcı Adı (USERNAME)</option>
              <option value="USER_ID">İsim Soyisim (USER_ID)</option>
              <option value="PHONE">Telefon Numarası</option>
            </select>
          </Field>
          <Field label="Engellenecek Değer">
            <input
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
              placeholder="Örn: 194.31.150.179 veya TR..."
              className={inputCls}
            />
          </Field>
          <Field label="Üye Adı Soyadı">
            <input
              value={form.playerName}
              onChange={(e) => setForm({ ...form, playerName: e.target.value })}
              placeholder="Örn: Alparslan kara"
              className={inputCls}
            />
          </Field>
          <Field label="Engelleme Gerekçesi">
            <textarea
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              rows={3}
              placeholder="Örn: Sahte dekont yükledi..."
              className={inputCls}
            />
          </Field>
          <button
            disabled={busy || !form.value || !form.reason}
            onClick={addItem}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white disabled:opacity-40"
          >
            <Ban size={14} /> Kara Listeye Ekle
          </button>
        </div>
      </Modal>
    </div>
  );
}
