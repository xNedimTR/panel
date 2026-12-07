"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  RefreshCw,
  Lock,
  Save,
  Percent,
  Plus,
  Trash2,
  ShieldOff,
} from "lucide-react";
import {
  Card,
  Spinner,
  EmptyState,
  Field,
  inputCls,
} from "@/components/ui";
import { formatTRY } from "@/lib/format";
import { getSession } from "@/lib/session";
import type {
  Group,
  Brand,
  BrandLock,
  DistributionRule,
} from "@/lib/types";

export default function DistributionPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [locks, setLocks] = useState<BrandLock[]>([]);
  const [rules, setRules] = useState<DistributionRule[]>([]);
  const [weights, setWeights] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  const [lockBrand, setLockBrand] = useState(0);
  const [lockGroup, setLockGroup] = useState(0);
  const [ruleBrand, setRuleBrand] = useState("Tüm Siteler");
  const [ruleGroup, setRuleGroup] = useState(0);
  const [ruleMax, setRuleMax] = useState("100000");

  useEffect(() => {
    const u = getSession();
    if (u && u.role !== "admin") {
      router.replace("/panel/yatirimlar");
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function load() {
    fetch("/api/rules")
      .then((r) => r.json())
      .then((d) => {
        setGroups(d.groups ?? []);
        setBrands(d.brands ?? []);
        setLocks(d.locks ?? []);
        setRules(d.rules ?? []);
        const w: Record<number, string> = {};
        (d.groups ?? []).forEach((g: Group) => {
          w[g.id] = String(g.weight ?? 0);
        });
        setWeights(w);
        if (!lockBrand && d.brands?.length) setLockBrand(d.brands[0].id);
        if (!lockGroup && d.groups?.length) setLockGroup(d.groups[0].id);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 4000);
  }

  const totalWeight = useMemo(
    () =>
      groups
        .filter((g) => g.status === "active")
        .reduce((s, g) => s + (parseInt(weights[g.id] ?? "0", 10) || 0), 0),
    [groups, weights]
  );

  async function saveWeights() {
    setBusy(true);
    try {
      const payload = groups.map((g) => ({
        id: g.id,
        weight: parseInt(weights[g.id] ?? "0", 10) || 0,
      }));
      const res = await fetch("/api/pool", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "weights", weights: payload, requesterRole: "admin" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash("Ağırlıklar kaydedildi.");
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function addLock() {
    setBusy(true);
    try {
      const res = await fetch("/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "lock", brandId: lockBrand, groupId: lockGroup }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash("Marka kilidi aktif edildi.");
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Eklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function addRule() {
    setBusy(true);
    try {
      const res = await fetch("/api/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "rule",
          brandScope: ruleBrand,
          groupId: ruleGroup || null,
          maxAmount: ruleMax,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash("Dağıtım kuralı oluşturuldu.");
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Eklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(kind: "lock" | "rule", id: number) {
    setBusy(true);
    try {
      const res = await fetch(`/api/rules?kind=${kind}&id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash(kind === "lock" ? "Marka kilidi kaldırıldı." : "Kural silindi.");
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Silinemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleRule(r: DistributionRule) {
    setBusy(true);
    try {
      const res = await fetch("/api/rules", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "rule",
          id: r.id,
          status: r.status === "active" ? "passive" : "active",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash("Kural durumu güncellendi.");
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Güncellenemedi.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Dağıtım kuralları yükleniyor..." />;

  return (
    <div>
      {toast && (
        <div className="fade-in mb-4 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-3 text-sm text-[#14d99a]">
          {toast}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">
            Akıllı Dağıtım, Yüzdelik Ağırlık &amp; Marka Kilidi Masası
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Yatırımların alt gruplara hangi ağırlıklarla dağıtılacağını canlı yönetin, marka
            kilidlerini tanımlayın.
          </p>
        </div>
        <button
          onClick={() => load()}
          className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-500"
        >
          <RefreshCw size={14} /> Yenile
        </button>
      </div>

      {/* Yüzdelik ağırlıklar */}
      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1a2740] px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Percent size={15} className="text-[#14d99a]" />
              Canlı Alt Grup Yatırım Ağırlıkları (Yüzde Paylaşımı)
            </h2>
            <p className="mt-1 text-[11px] text-slate-500">
              Havuzdaki tüm aktif alt grupların dağıtım ağırlığı yüzdelerini belirleyin. Toplam tam
              olarak %100 olmalıdır.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                totalWeight === 100
                  ? "bg-[#14d99a]/15 text-[#14d99a]"
                  : "bg-rose-500/15 text-rose-300"
              }`}
            >
              Toplam: %{totalWeight} (%100 Olmalı!)
            </span>
            <button
              disabled={busy}
              onClick={saveWeights}
              className="flex items-center gap-1.5 rounded-xl bg-[#14d99a] px-4 py-2 text-sm font-bold text-[#06281c] hover:bg-[#2ee7ad] disabled:opacity-40"
            >
              <Save size={15} /> Ağırlıkları Kaydet
            </button>
          </div>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => {
            const isActive = g.status === "active";
            return (
              <div
                key={g.id}
                className="rounded-2xl border border-[#243354] bg-[#0b1220] p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-white">{g.name}</p>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      isActive
                        ? "bg-[#14d99a]/15 text-[#14d99a]"
                        : "bg-slate-500/15 text-slate-400"
                    }`}
                  >
                    {isActive ? "● Aktif" : "○ Pasif"}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={weights[g.id] ?? "0"}
                    onChange={(e) =>
                      setWeights((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                    className={`${inputCls} text-center font-bold tabular-nums`}
                  />
                  <span className="text-lg font-bold text-slate-300">%</span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Marka kilidi */}
      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Lock size={15} className="text-violet-400" /> Yeni Marka Kilidi Tanımla
          </h2>
          <p className="mt-1 text-[11px] text-slate-500">
            Seçilen sitenin tüm yatırımlarını doğrudan belirli bir alt gruba yönlendirin.
          </p>
          <div className="mt-4 space-y-4">
            <Field label="Site / Marka:">
              <select
                value={lockBrand}
                onChange={(e) => setLockBrand(parseInt(e.target.value, 10))}
                className={inputCls}
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Hedef Alt Grup (Kilitlenecek Ekip):">
              <select
                value={lockGroup}
                onChange={(e) => setLockGroup(parseInt(e.target.value, 10))}
                className={inputCls}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </Field>
            <button
              disabled={busy || !lockBrand || !lockGroup}
              onClick={addLock}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white hover:bg-violet-500 disabled:opacity-40"
            >
              <Lock size={15} /> Marka Kilidini Aktif Et
            </button>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#1a2740] px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-white">
                Aktif Marka Kilidi &amp; Özel Yönlendirmeler
              </h2>
              <p className="mt-1 text-[11px] text-slate-500">
                Öncelikli kural motoru tarafından işletilen aktif kilidi
              </p>
            </div>
            <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-[11px] font-bold text-violet-300">
              {locks.length} Kilit
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Site / Marka</th>
                  <th className="px-5 py-3">Hedef Alt Grup</th>
                  <th className="px-5 py-3">Öncelik</th>
                  <th className="px-5 py-3">Durum</th>
                  <th className="px-5 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {locks.map((l) => (
                  <tr key={l.id} className="border-b border-[#1a2740]/70">
                    <td className="px-5 py-3 text-slate-200">{l.brandName}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[11px] font-semibold text-violet-300">
                        {l.groupName}
                      </span>
                    </td>
                    <td className="px-5 py-3 tabular-nums text-slate-300">{l.priority}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-md bg-[#14d99a]/15 px-2 py-0.5 text-[10px] font-bold text-[#14d99a]">
                        AKTİF
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        disabled={busy}
                        onClick={() => removeItem("lock", l.id)}
                        className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 disabled:opacity-40"
                      >
                        <Trash2 size={11} className="inline" /> Kaldır
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {locks.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-500">
                Tanımlı özel marka kilidi bulunmuyor.
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Tüm dağıtım & kural listesi */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1a2740] px-5 py-4">
          <h2 className="text-sm font-bold text-white">Tüm Dağıtım &amp; Kural Listesi</h2>
          <div className="flex flex-wrap items-end gap-2">
            <select
              value={ruleBrand}
              onChange={(e) => setRuleBrand(e.target.value)}
              className={`${inputCls} w-40 py-2 text-xs`}
            >
              <option>Tüm Siteler</option>
              {brands.map((b) => (
                <option key={b.id} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={ruleGroup}
              onChange={(e) => setRuleGroup(parseInt(e.target.value, 10))}
              className={`${inputCls} w-40 py-2 text-xs`}
            >
              <option value={0}>Ağırlık Matrisi</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <input
              value={ruleMax}
              onChange={(e) => setRuleMax(e.target.value)}
              placeholder="Maks tutar"
              className={`${inputCls} w-32 py-2 text-xs`}
            />
            <button
              disabled={busy}
              onClick={addRule}
              className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-40"
            >
              <Plus size={13} /> Kural Ekle
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Kural ID</th>
                <th className="px-5 py-3">Tür</th>
                <th className="px-5 py-3">Marka Kapsamı</th>
                <th className="px-5 py-3">Hedef Alt Grup</th>
                <th className="px-5 py-3">Ağırlık Payı</th>
                <th className="px-5 py-3">Tutar Aralığı</th>
                <th className="px-5 py-3">Durum</th>
                <th className="px-5 py-3 text-right">Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} className="border-b border-[#1a2740]/70 hover:bg-white/[0.02]">
                  <td className="px-5 py-3.5 font-mono text-[12px] font-semibold text-amber-400">
                    {r.ruleId}
                  </td>
                  <td className="px-5 py-3.5 text-slate-200">{r.type}</td>
                  <td className="px-5 py-3.5 text-slate-300">{r.brandScope}</td>
                  <td className="px-5 py-3.5 text-slate-300">{r.groupName}</td>
                  <td className="px-5 py-3.5 text-[#14d99a]">{r.weightShare}</td>
                  <td className="px-5 py-3.5 tabular-nums text-slate-300">
                    {formatTRY(r.minAmount)} - {formatTRY(r.maxAmount)}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        r.status === "active"
                          ? "bg-[#14d99a]/15 text-[#14d99a]"
                          : "bg-slate-500/15 text-slate-400"
                      }`}
                    >
                      {r.status === "active" ? "● AKTİF" : "○ PASİF"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex justify-end gap-1.5">
                      <button
                        disabled={busy}
                        onClick={() => toggleRule(r)}
                        className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-300 disabled:opacity-40"
                      >
                        <ShieldOff size={11} className="inline" />{" "}
                        {r.status === "active" ? "Pasife Al" : "Aktife Al"}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => removeItem("rule", r.id)}
                        className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 disabled:opacity-40"
                      >
                        <Trash2 size={11} className="inline" /> Sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rules.length === 0 && <EmptyState text="Henüz dağıtım kuralı yok." />}
        </div>
      </Card>
    </div>
  );
}
