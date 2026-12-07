"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Pause, Play, Users, Wallet, Activity, Coins } from "lucide-react";
import {
  Card,
  Spinner,
  EmptyState,
  Modal,
  Field,
  inputCls,
} from "@/components/ui";
import { formatTRY } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { PoolGroup, PoolAccount, Brand, SessionUser } from "@/lib/types";

function fmtIban(iban: string) {
  const clean = (iban || "").replace(/\s/g, "");
  return clean.replace(/(.{4})/g, "$1 ").trim();
}

export default function PoolPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [groups, setGroups] = useState<PoolGroup[]>([]);
  const [accounts, setAccounts] = useState<PoolAccount[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [stats, setStats] = useState({
    activeIban: 0,
    totalIban: 0,
    activeGroups: 0,
    totalGroups: 0,
    todayVolume: 0,
    remainingQuota: 0,
  });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [quotaRow, setQuotaRow] = useState<PoolGroup | null>(null);
  const [quotaValue, setQuotaValue] = useState("");
  const [commissionDraft, setCommissionDraft] = useState<
    Record<number, { dep: string; wd: string }>
  >({});

  useEffect(() => {
    const u = getSession();
    setUser(u);
    if (u && u.role !== "admin") return;
    load();
    const t = setInterval(() => load(true), 15000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function load(silent = false) {
    fetch("/api/pool")
      .then((r) => r.json())
      .then((d) => {
        setGroups(d.groups ?? []);
        setAccounts(d.accounts ?? []);
        setBrands(d.brands ?? []);
        setStats(d.stats ?? stats);
        const draft: Record<number, { dep: string; wd: string }> = {};
        (d.brands ?? []).forEach((b: Brand) => {
          draft[b.id] = {
            dep: String(b.depositCommission ?? 0),
            wd: String(b.withdrawCommission ?? 0),
          };
        });
        setCommissionDraft(draft);
      })
      .catch(() => null)
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 3500);
  }

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch("/api/pool", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, requesterRole: user?.role ?? "employee" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash("Kayıt güncellendi.");
      setQuotaRow(null);
      load(true);
    } catch (e) {
      flash(e instanceof Error ? e.message : "İşlem başarısız.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Havuz verileri yükleniyor..." />;
  if (user && user.role !== "admin") {
    return (
      <div className="py-24 text-center text-sm text-slate-500">
        Bu bölüme yalnızca kurucu ve süper admin erişebilir.
      </div>
    );
  }

  return (
    <div>
      {toast && (
        <div className="fade-in mb-3 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-2.5 text-sm text-[#14d99a]">
          {toast}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">
            Merkezi Havuz Kontrol &amp; Canlı IBAN Masası
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tüm çalışan havuzlarını izleyin, şüpheli IBAN&apos;ları tek tıkla kapatın ve site
            komisyonlarını yönetin.
          </p>
        </div>
        <button
          onClick={() => load()}
          className="flex items-center gap-1.5 rounded-lg border border-[#243354] bg-[#10192c] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
        >
          <RefreshCw size={13} /> Yenile
        </button>
      </div>

      {/* KPI'lar */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-[#14d99a]/10 p-2.5 text-[#14d99a]">
              <Wallet size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500">Canlı Aktif IBAN</p>
              <p className="text-2xl font-bold text-[#14d99a]">
                {stats.activeIban} / {stats.totalIban} IBAN
              </p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-sky-500/10 p-2.5 text-sky-400">
              <Users size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500">Aktif Havuzlar</p>
              <p className="text-2xl font-bold text-sky-400">
                {stats.activeGroups} / {stats.totalGroups}
              </p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-500/10 p-2.5 text-amber-400">
              <Activity size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500">Bugünkü Havuz Hacmi</p>
              <p className="text-2xl font-bold text-amber-400">{formatTRY(stats.todayVolume)}</p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-violet-500/10 p-2.5 text-violet-400">
              <Coins size={20} />
            </div>
            <div>
              <p className="text-xs text-slate-500">Kalan Yatırım Kotası (aktif gruplar)</p>
              <p className="text-2xl font-bold text-violet-400">
                {formatTRY(stats.remainingQuota)}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* 1. ÇALIŞAN & HAVUZ DURUM MASASI */}
      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a2740] px-5 py-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            1. Çalışan &amp; Havuz Durum Masası
          </h2>
          <span className="text-[11px] text-slate-500">Tek Tıkla Acil Durdurma / Başlatma</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Grup / Çalışan</th>
                <th className="px-5 py-3">Durum</th>
                <th className="px-5 py-3">Yatırım Kotası</th>
                <th className="px-5 py-3">Bugünkü Hacim</th>
                <th className="px-5 py-3">Başarı Oranı</th>
                <th className="px-5 py-3 text-right">Acil Müdahale</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => {
                const isActive = g.status === "active";
                return (
                  <tr
                    key={g.id}
                    className={`border-b border-[#1a2740]/70 hover:bg-white/[0.02] ${
                      isActive ? "" : "opacity-70"
                    }`}
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-100">{g.name}</p>
                      <p className="text-[11px] text-amber-300/80">
                        Personel:{" "}
                        {g.personnel.length ? g.personnel.join(", ") : "atanmamış"}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold ${
                          isActive
                            ? "bg-[#14d99a]/15 text-[#14d99a]"
                            : "bg-slate-500/15 text-slate-400"
                        }`}
                      >
                        {isActive ? "●" : "○"} {isActive ? "AKTİF" : "PASİF"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          g.remainingQuota > 0 ? "text-[#14d99a]" : "text-rose-400"
                        }`}
                      >
                        Kalan {formatTRY(g.remainingQuota)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Toplam {formatTRY(g.totalQuota)} · Kullanılan {formatTRY(g.usedQuota)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Başlangıç {formatTRY(g.depositQuota)} · Ödenen çekim{" "}
                        {formatTRY(g.paidWithdrawals)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Ödenecek çekim {formatTRY(g.pendingWithdrawals)}
                      </p>
                      <button
                        onClick={() => {
                          setQuotaRow(g);
                          setQuotaValue(String(g.depositQuota));
                        }}
                        className="mt-1 text-[11px] font-medium text-sky-400 underline underline-offset-2 hover:text-sky-300"
                      >
                        Başlangıç kotasını değiştir
                      </button>
                    </td>
                    <td className="px-5 py-4 font-semibold tabular-nums text-amber-400">
                      {formatTRY(g.todayVolume)}
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-slate-200">%{g.successRate}</p>
                      <p className="text-[11px] text-slate-500">
                        {g.approved}/{g.total} Onay
                      </p>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {isActive ? (
                        <button
                          disabled={busy}
                          onClick={() =>
                            patch({ action: "group_status", groupId: g.id, status: "paused" })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
                        >
                          <Pause size={12} /> Havuzu Durdur
                        </button>
                      ) : (
                        <button
                          disabled={busy}
                          onClick={() =>
                            patch({ action: "group_status", groupId: g.id, status: "active" })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#14d99a]/40 bg-[#14d99a]/10 px-3 py-1.5 text-[11px] font-bold text-[#14d99a] hover:bg-[#14d99a]/20 disabled:opacity-40"
                        >
                          <Play size={12} /> Havuzu Aç
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {groups.length === 0 && <EmptyState text="Kayıtlı havuz bulunmuyor." />}
        </div>
      </Card>

      {/* 2. CANLI IBAN HAVUZ MASASI */}
      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a2740] px-5 py-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            2. Canlı IBAN Havuz Masası (Tüm Aktif Banka Hesapları)
          </h2>
          <span className="text-[11px] font-semibold text-amber-400">Admin Zorla Kapatma Yetkisi</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Banka &amp; Hesap</th>
                <th className="px-5 py-3">IBAN Numarası</th>
                <th className="px-5 py-3">Ait Olduğu Grup</th>
                <th className="px-5 py-3">Toplanan Hacim / Limit</th>
                <th className="px-5 py-3">Kalan Limit</th>
                <th className="px-5 py-3">Durum</th>
                <th className="px-5 py-3 text-right">Admin Aksiyonu</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => {
                const isActive = a.status === "active";
                const remaining = Math.max(0, a.limitAmount - a.collected);
                return (
                  <tr
                    key={a.id}
                    className={`border-b border-[#1a2740]/70 hover:bg-white/[0.02] ${
                      isActive ? "" : "opacity-75"
                    }`}
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-100">{a.bankName}</p>
                      <p className="text-[11px] text-slate-300">{a.holderName}</p>
                      <p className="text-[11px] text-slate-500">Ekleyen: {a.addedBy || "—"}</p>
                    </td>
                    <td className="px-5 py-4 font-mono text-[12px] tracking-wide text-amber-300/90">
                      {fmtIban(a.iban)}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[11px] font-semibold text-violet-300">
                        {a.groupName}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {formatTRY(a.collected)} / {formatTRY(a.limitAmount)}
                    </td>
                    <td className="px-5 py-4 font-semibold tabular-nums text-sky-400">
                      {formatTRY(remaining)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`text-[11px] font-bold ${
                          isActive ? "text-[#14d99a]" : "text-rose-400"
                        }`}
                      >
                        {isActive ? "AKTİF" : "KAPATILDI"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {isActive ? (
                        <button
                          disabled={busy}
                          onClick={() => patch({ action: "account_toggle", accountId: a.id })}
                          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
                        >
                          Zorla Kapat
                        </button>
                      ) : (
                        <button
                          disabled={busy}
                          onClick={() => patch({ action: "account_toggle", accountId: a.id })}
                          className="rounded-lg border border-[#14d99a]/40 bg-[#14d99a]/10 px-3 py-1.5 text-[11px] font-bold text-[#14d99a] hover:bg-[#14d99a]/20 disabled:opacity-40"
                        >
                          Aktife Al
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {accounts.length === 0 && <EmptyState text="Kayıtlı IBAN bulunmuyor." />}
        </div>
      </Card>

      {/* 3. SİTE / MARKA KOMİSYON AYARLAMA PANELİ */}
      <Card className="overflow-hidden">
        <div className="border-b border-[#1a2740] px-5 py-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            3. Site / Marka Komisyon Ayarlama Paneli
          </h2>
          <p className="mt-1 text-[11px] text-slate-500">
            Oranlar güncellendiğinde Site Finans Paneli (/merchant/reports) anında otomatik yenilenir.
          </p>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
          {brands.map((b) => {
            const d = commissionDraft[b.id] ?? { dep: "0", wd: "0" };
            return (
              <div key={b.id} className="rounded-2xl border border-[#243354] bg-[#0b1220] p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-white">{b.name}</h3>
                  <span className="text-[11px] font-medium text-amber-400">
                    brand-{1792478167567 + b.id * 13}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  Kasa:{" "}
                  <span className="font-bold text-[#14d99a]">
                    {formatTRY(b.cashBalance ?? 0)}
                  </span>
                </p>
                <div className="mt-4 space-y-3">
                  <Field label="Yatırım Komisyonu (%)">
                    <input
                      value={d.dep}
                      onChange={(e) =>
                        setCommissionDraft((prev) => ({
                          ...prev,
                          [b.id]: { ...d, dep: e.target.value },
                        }))
                      }
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Çekim Komisyonu (%)">
                    <input
                      value={d.wd}
                      onChange={(e) =>
                        setCommissionDraft((prev) => ({
                          ...prev,
                          [b.id]: { ...d, wd: e.target.value },
                        }))
                      }
                      className={inputCls}
                    />
                  </Field>
                </div>
                <button
                  disabled={busy}
                  onClick={() =>
                    patch({
                      action: "brand_commission",
                      brandId: b.id,
                      depositCommission: d.dep,
                      withdrawCommission: d.wd,
                    })
                  }
                  className="mt-4 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-40"
                >
                  Komisyonu Kaydet
                </button>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Kota değiştirme modalı */}
      <Modal
        open={!!quotaRow}
        onClose={() => setQuotaRow(null)}
        title="Başlangıç Yatırım Kotasını Değiştir"
      >
        {quotaRow && (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              <span className="font-semibold text-white">{quotaRow.name}</span> grubunun
              başlangıç yatırım kotası.
            </p>
            <Field label="Başlangıç Yatırım Kotası (₺)">
              <input
                type="number"
                value={quotaValue}
                onChange={(e) => setQuotaValue(e.target.value)}
                className={inputCls}
              />
            </Field>
            <p className="rounded-xl bg-[#0b1220] px-4 py-3 text-xs leading-relaxed text-slate-500">
              Grup önce bu tutar kadar yatırım alır. Ödediği çekim toplamı bu tutarı geçtikçe
              kotası büyür; kotaya biterse yatırım almaz.
            </p>
            <button
              disabled={busy}
              onClick={() =>
                patch({
                  action: "group_quota",
                  groupId: quotaRow.id,
                  depositQuota: quotaValue,
                })
              }
              className="w-full rounded-xl bg-[#14d99a] py-2.5 text-sm font-bold text-[#06281c] disabled:opacity-40"
            >
              Kotayı Kaydet
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
