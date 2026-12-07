"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  Users,
  Lock,
  ScrollText,
  Scale,
} from "lucide-react";
import {
  Card,
  Spinner,
  EmptyState,
  Modal,
  Field,
  inputCls,
} from "@/components/ui";
import { formatTRY, formatDateTime } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { CashLogEntry, SessionUser } from "@/lib/types";

interface BrandCash {
  id: number;
  name: string;
  todayDeposit: number;
  totalDeposit: number;
  totalWithdrawal: number;
  netCash: number;
}

interface GroupCash {
  id: number;
  name: string;
  status: string;
  dailyLimit: number;
  depositQuota: number;
  todayDeposit: number;
  todayWithdrawal: number;
  currentCash: number;
}

export default function CashAndReconciliationPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [brands, setBrands] = useState<BrandCash[]>([]);
  const [groups, setGroups] = useState<GroupCash[]>([]);
  const [logs, setLogs] = useState<CashLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  const [modalMode, setModalMode] = useState<"adjust" | "reconcile" | null>(null);
  const [targetType, setTargetType] = useState<"group" | "brand">("group");
  const [targetId, setTargetId] = useState(0);
  const [newAmount, setNewAmount] = useState("");
  const [pin, setPin] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    setUser(getSession());
    load();
  }, []);

  function load() {
    fetch("/api/finance/cash")
      .then((r) => r.json())
      .then((d) => {
        setBrands(d.brands ?? []);
        setGroups(d.groups ?? []);
        setLogs(d.logs ?? []);
        if (!targetId && d.groups?.length) setTargetId(d.groups[0].id);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 4500);
  }

  function openModal(mode: "adjust" | "reconcile") {
    setModalMode(mode);
    setTargetType("group");
    const firstG = groups[0];
    setTargetId(firstG?.id ?? 0);
    setNewAmount(firstG ? String(firstG.currentCash) : "0");
    setPin("");
    setReason("");
  }

  function getCurrentTargetBalance() {
    if (targetType === "brand") {
      return brands.find((b) => b.id === targetId)?.netCash ?? 0;
    }
    return groups.find((g) => g.id === targetId)?.currentCash ?? 0;
  }

  async function submit() {
    if (!modalMode) return;
    setBusy(true);
    try {
      const res = await fetch("/api/finance/cash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: modalMode,
          targetType,
          targetId,
          newAmount: parseInt(newAmount || "0", 10),
          pin,
          actor: user?.name ?? "kurucu",
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setModalMode(null);
      flash(
        modalMode === "reconcile"
          ? "Gün sonu mutabakatı kaydedildi ve alt loglara işlendi."
          : "Bakiye düzeltmesi kaydedildi."
      );
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "İşlem başarısız.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Kasa & mutabakat verileri yükleniyor..." />;

  const isAdmin = user?.role === "admin";
  const currentOld = getCurrentTargetBalance();
  const parsedNew = parseInt(newAmount || "0", 10) || 0;
  const previewDiff = parsedNew - currentOld;

  return (
    <div>
      {toast && (
        <div className="fade-in mb-4 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-3 text-sm text-[#14d99a]">
          {toast}
        </div>
      )}

      {/* Başlık */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Kasa &amp; Bakiye Yönetimi</h1>
          <p className="mt-1 text-sm text-slate-500">
            Markaların ve alt grupların anlık bakiyeleri, günlük site yatırımları ve gün sonu
            mutabakat kayıtları.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => openModal("reconcile")}
            className="flex items-center gap-1.5 rounded-xl bg-[#14d99a] px-4 py-2.5 text-sm font-bold text-[#06281c] hover:bg-[#2ee7ad]"
          >
            <Scale size={15} /> Gün Sonu Mutabakatı Yap
          </button>
          {isAdmin && (
            <button
              onClick={() => openModal("adjust")}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-500"
            >
              <Lock size={14} /> Manuel Bakiye Düzelt (PIN)
            </button>
          )}
        </div>
      </div>

      {/* Marka Kasa Durumları + Kasa Mutabakat Grubu */}
      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
            <Building2 size={16} className="text-indigo-400" />
            Marka Kasa Durumları
          </h2>
          <div className="space-y-2.5">
            {brands.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-xl border border-[#1a2740] bg-[#0b1220] px-4 py-3.5"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{b.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Bugün Yatırım:{" "}
                    <span className="font-semibold text-[#14d99a]">
                      {formatTRY(b.todayDeposit)}
                    </span>{" "}
                    · Toplam Yatırım: {formatTRY(b.totalDeposit)}
                  </p>
                </div>
                <p className="text-base font-bold tabular-nums text-[#14d99a]">
                  {formatTRY(b.netCash)}
                </p>
              </div>
            ))}
            {brands.length === 0 && <EmptyState text="Marka kaydı yok." />}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
            <Users size={16} className="text-sky-400" />
            Kasa Mutabakat Grubu (Alt Grup Kasaları)
          </h2>
          <div className="space-y-2.5">
            {groups.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between rounded-xl border border-[#1a2740] bg-[#0b1220] px-4 py-3.5"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{g.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Bugün: +{formatTRY(g.todayDeposit)} / −{formatTRY(g.todayWithdrawal)}
                  </p>
                </div>
                <p className="text-sm font-bold tabular-nums text-sky-400">
                  {formatTRY(g.currentCash)}{" "}
                  <span className="font-normal text-slate-500">
                    / {formatTRY(g.dailyLimit)}
                  </span>
                </p>
              </div>
            ))}
            {groups.length === 0 && <EmptyState text="Alt grup yok." />}
          </div>
        </Card>
      </div>

      {/* Son Kasa Düzeltme & Gün Sonu Mutabakat Logları */}
      <Card className="overflow-hidden">
        <div className="border-b border-[#1a2740] px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <ScrollText size={15} className="text-slate-400" />
            Son Kasa Düzeltme &amp; Gün Sonu Mutabakat Logları
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Tarih</th>
                <th className="px-5 py-3">Hedef</th>
                <th className="px-5 py-3">Eski</th>
                <th className="px-5 py-3">Fark</th>
                <th className="px-5 py-3">Yeni</th>
                <th className="px-5 py-3">Yetkili</th>
                <th className="px-5 py-3">Gerekçe</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-[#1a2740]/70 hover:bg-white/[0.02]">
                  <td className="whitespace-nowrap px-5 py-3 text-xs tabular-nums text-slate-400">
                    {formatDateTime(l.createdAt)}
                  </td>
                  <td className="px-5 py-3 font-semibold text-white">{l.targetName}</td>
                  <td className="px-5 py-3 tabular-nums text-slate-400">
                    {formatTRY(l.oldBalance)}
                  </td>
                  <td
                    className={`px-5 py-3 font-bold tabular-nums ${
                      l.diff === 0
                        ? "text-slate-400"
                        : l.diff > 0
                          ? "text-[#14d99a]"
                          : "text-rose-400"
                    }`}
                  >
                    {l.diff > 0 ? "+" : ""}
                    {formatTRY(l.diff)}
                  </td>
                  <td className="px-5 py-3 font-bold tabular-nums text-sky-400">
                    {formatTRY(l.newBalance)}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-300">{l.actor}</td>
                  <td className="px-5 py-3 text-xs text-slate-300">{l.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {logs.length === 0 && (
            <EmptyState text="Henüz kasa mutabakat veya düzeltme logu bulunmuyor." />
          )}
        </div>
      </Card>

      {/* Mutabakat / Bakiye Düzelt Modalı */}
      <Modal
        open={!!modalMode}
        onClose={() => setModalMode(null)}
        title={
          modalMode === "reconcile"
            ? "Gün Sonu Mutabakatı Yap"
            : "Manuel Bakiye Düzelt (PIN)"
        }
      >
        <div className="space-y-4">
          <Field label="Kasa Tipi">
            <select
              value={targetType}
              onChange={(e) => {
                const t = e.target.value as "group" | "brand";
                setTargetType(t);
                const first = t === "brand" ? brands[0] : groups[0];
                setTargetId(first?.id ?? 0);
                setNewAmount(
                  first
                    ? String(t === "brand" ? (first as BrandCash).netCash : (first as GroupCash).currentCash)
                    : "0"
                );
              }}
              className={inputCls}
            >
              <option value="group">Alt Grup Kasası</option>
              <option value="brand">Marka / Site Kasası</option>
            </select>
          </Field>

          <Field label="Hedef Kasa">
            <select
              value={targetId}
              onChange={(e) => {
                const id = parseInt(e.target.value, 10);
                setTargetId(id);
                const val =
                  targetType === "brand"
                    ? brands.find((b) => b.id === id)?.netCash ?? 0
                    : groups.find((g) => g.id === id)?.currentCash ?? 0;
                setNewAmount(String(val));
              }}
              className={inputCls}
            >
              {targetType === "group"
                ? groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} (Mevcut: {formatTRY(g.currentCash)})
                    </option>
                  ))
                : brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} (Mevcut: {formatTRY(b.netCash)})
                    </option>
                  ))}
            </select>
          </Field>

          <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Önceki Bakiye:</span>
              <span className="font-bold text-white">{formatTRY(currentOld)}</span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-slate-400">Fark:</span>
              <span
                className={`font-bold ${
                  previewDiff >= 0 ? "text-[#14d99a]" : "text-rose-400"
                }`}
              >
                {previewDiff > 0 ? "+" : ""}
                {formatTRY(previewDiff)}
              </span>
            </div>
          </div>

          <Field
            label={
              modalMode === "reconcile"
                ? "Gün Sonu Sayılan Güncel Kasa (₺)"
                : "Yeni Bakiye (₺)"
            }
          >
            <input
              type="number"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              className={inputCls}
            />
          </Field>

          {modalMode === "adjust" && (
            <Field label="Güvenlik PIN (Varsayılan: 1234)">
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="1234"
                className={inputCls}
              />
            </Field>
          )}

          <Field label="Gerekçe / Gün Sonu Notu">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              placeholder="Örn: Gün sonu sayım ile eşitlendi..."
              className={inputCls}
            />
          </Field>

          <button
            disabled={busy}
            onClick={submit}
            className="w-full rounded-xl bg-[#14d99a] py-2.5 text-sm font-bold text-[#06281c] hover:bg-[#2ee7ad] disabled:opacity-40"
          >
            {modalMode === "reconcile"
              ? "Gün Sonu Mutabakatını Kaydet"
              : "Bakiyeyi Güncelle"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
