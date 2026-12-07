"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  Wallet,
  TrendingUp,
  TrendingDown,
  Save,
  Ban,
  Crown,
  UserCheck,
  Percent,
} from "lucide-react";
import {
  Card,
  Badge,
  Spinner,
  EmptyState,
  PageHeader,
  Modal,
} from "@/components/ui";
import { formatTRY, formatNumber, timeAgo, clamp } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { Player } from "@/lib/types";

function netProfit(p: Player) {
  return p.totalWagered - p.totalWon;
}

export default function BettingPlayersPage() {
  const router = useRouter();
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<Player | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");

  const [editChance, setEditChance] = useState(45);
  const [editRisk, setEditRisk] = useState("medium");
  const [editNote, setEditNote] = useState("");

  useEffect(() => {
    const u = getSession();
    if (u && u.role !== "admin") {
      router.replace("/panel/yatirimlar");
      return;
    }
    load();
  }, [router]);

  function load() {
    fetch("/api/players")
      .then((r) => r.json())
      .then((d) => setPlayers(d.players ?? []))
      .catch(() => null)
      .finally(() => setLoading(false));
  }

  function openEdit(p: Player) {
    setSelected(p);
    setEditChance(p.winChance);
    setEditRisk(p.riskLevel);
    setEditNote(p.note);
  }

  async function savePlayer() {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/players/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          winChance: editChance,
          riskLevel: editRisk,
          note: editNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Kaydedilemedi.");
      setPlayers((prev) =>
        prev.map((p) => (p.id === data.player.id ? data.player : p))
      );
      setSelected(null);
      flash("Oyuncu ayarları güncellendi.");
    } catch (e) {
      flash(e instanceof Error ? e.message : "Hata oluştu.");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(p: Player, status: string) {
    const res = await fetch(`/api/players/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (res.ok) {
      setPlayers((prev) => prev.map((x) => (x.id === p.id ? data.player : x)));
      flash(
        status === "suspended"
          ? `${p.username} askıya alındı.`
          : `${p.username} durumu güncellendi.`
      );
    }
  }

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  const filtered = useMemo(() => {
    return players.filter((p) => {
      const q = search.toLowerCase();
      const matchQ =
        !q ||
        p.username.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q);
      const matchS = statusFilter === "all" || p.status === statusFilter;
      return matchQ && matchS;
    });
  }, [players, search, statusFilter]);

  const totals = useMemo(
    () => ({
      balance: players.reduce((s, p) => s + p.balance, 0),
      profit: players.reduce((s, p) => s + netProfit(p), 0),
      avgChance:
        players.length > 0
          ? players.reduce((s, p) => s + p.winChance, 0) / players.length
          : 0,
    }),
    [players]
  );

  if (loading) return <Spinner label="Oyuncular yükleniyor..." />;

  return (
    <div>
      <PageHeader
        title="Oyuncu Kazanma İhtimalleri"
        description="Oyuncu bakiyeleri, performansları ve kişiye özel kazanma ihtimali ayarları."
      />

      {toast && (
        <div className="fade-in mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
          {toast}
        </div>
      )}

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="flex items-center gap-4 p-4">
          <div className="rounded-xl bg-teal-500/10 p-2.5 text-teal-400">
            <Wallet size={20} />
          </div>
          <div>
            <p className="text-xs text-slate-500">Toplam Oyuncu Bakiyesi</p>
            <p className="text-lg font-bold tabular-nums text-white">{formatTRY(totals.balance)}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div className="rounded-xl bg-emerald-500/10 p-2.5 text-emerald-400">
            <TrendingUp size={20} />
          </div>
          <div>
            <p className="text-xs text-slate-500">Oyunculardan Net Kasa Kazancı</p>
            <p className="text-lg font-bold tabular-nums text-white">{formatTRY(totals.profit)}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-4">
          <div className="rounded-xl bg-amber-500/10 p-2.5 text-amber-400">
            <Percent size={20} />
          </div>
          <div>
            <p className="text-xs text-slate-500">Ortalama Kazanma İhtimali</p>
            <p className="text-lg font-bold tabular-nums text-white">
              %{totals.avgChance.toFixed(1)}
            </p>
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#1a2740] p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Kullanıcı adı, isim veya e-posta ara..."
              className="w-full rounded-xl border border-[#243354] bg-[#0b1220] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-600 outline-none focus:border-[#14d99a]/60"
            />
          </div>
          <div className="flex gap-2">
            {[
              { v: "all", l: "Tümü" },
              { v: "active", l: "Aktif" },
              { v: "vip", l: "VIP" },
              { v: "suspended", l: "Askıda" },
            ].map((f) => (
              <button
                key={f.v}
                onClick={() => setStatusFilter(f.v)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  statusFilter === f.v
                    ? "bg-[#14d99a] text-[#06281c]"
                    : "border border-[#243354] bg-[#0b1220] text-slate-400 hover:text-white"
                }`}
              >
                {f.l}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3 font-semibold">Oyuncu</th>
                <th className="px-5 py-3 font-semibold">Bakiye</th>
                <th className="px-5 py-3 font-semibold">Yatırım / Çekim</th>
                <th className="px-5 py-3 font-semibold">Ciro / Kazanç</th>
                <th className="px-5 py-3 font-semibold">Kasa Net</th>
                <th className="px-5 py-3 font-semibold">Kazanma İhtimali</th>
                <th className="px-5 py-3 font-semibold">Risk</th>
                <th className="px-5 py-3 font-semibold">Durum</th>
                <th className="px-5 py-3 text-right font-semibold">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1a2740]/70">
              {filtered.map((p) => {
                const profit = netProfit(p);
                return (
                  <tr key={p.id} className="transition hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1a2740] text-xs font-bold text-slate-200">
                          {p.fullName.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-100">
                            {p.username}
                            {p.status === "vip" && (
                              <Crown size={13} className="ml-1.5 inline text-amber-400" />
                            )}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {p.fullName} • {timeAgo(p.lastActiveAt)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-bold tabular-nums text-slate-100">
                      {formatTRY(p.balance)}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-slate-400">
                      <span className="text-emerald-400">{formatTRY(p.totalDeposited)}</span>
                      {" / "}
                      <span className="text-rose-400">{formatTRY(p.totalWithdrawn)}</span>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-slate-400">
                      {formatTRY(p.totalWagered)}
                      <span className="text-slate-600"> / </span>
                      <span className="text-slate-200">{formatTRY(p.totalWon)}</span>
                      <p className="text-[11px] text-slate-600">{formatNumber(p.betCount)} bahis</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`flex items-center gap-1 font-bold tabular-nums ${
                          profit >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {profit >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                        {formatTRY(profit)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#1a2740]">
                          <div
                            className={`h-full rounded-full ${
                              p.winChance >= 50
                                ? "bg-rose-500"
                                : p.winChance >= 45
                                  ? "bg-amber-500"
                                  : "bg-[#14d99a]"
                            }`}
                            style={{ width: `${clamp(p.winChance, 0, 100)}%` }}
                          />
                        </div>
                        <span className="font-bold tabular-nums text-slate-200">
                          %{p.winChance.toFixed(0)}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge status={p.riskLevel} />
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge status={p.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(p)}
                          className="flex items-center gap-1.5 rounded-lg border border-[#243354] bg-[#10192c] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-[#14d99a]/50 hover:text-[#14d99a]"
                        >
                          <SlidersHorizontal size={13} /> Oranlar
                        </button>
                        {p.status !== "suspended" ? (
                          <button
                            onClick={() => setStatus(p, "suspended")}
                            className="rounded-lg border border-[#243354] bg-[#10192c] p-1.5 text-slate-300 hover:text-rose-400"
                            title="Askıya Al"
                          >
                            <Ban size={14} />
                          </button>
                        ) : (
                          <button
                            onClick={() => setStatus(p, "active")}
                            className="rounded-lg border border-[#243354] bg-[#10192c] p-1.5 text-slate-300 hover:text-[#14d99a]"
                            title="Aktif Et"
                          >
                            <UserCheck size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && <EmptyState text="Aramanıza uygun oyuncu bulunamadı." />}
        </div>
      </Card>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.username} — Kazanma İhtimali Ayarı` : ""}
        wide
      >
        {selected && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#1a2740] bg-[#0b1220] p-5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold text-slate-100">
                  Oyuncuya Özel Kazanma İhtimali
                </label>
                <span className="rounded-lg bg-[#14d99a]/15 px-3 py-1 text-lg font-extrabold tabular-nums text-[#14d99a]">
                  %{editChance.toFixed(0)}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={95}
                step={1}
                value={editChance}
                onChange={(e) => setEditChance(parseFloat(e.target.value))}
                className="mt-4 w-full"
              />
              <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                <span>%1 — Neredeyse hiç kazanmaz</span>
                <span>%45 — Nötr (baz)</span>
                <span>%95 — Çok şanslı</span>
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setSelected(null)}
                className="rounded-xl border border-[#243354] px-5 py-2.5 text-sm font-semibold text-slate-300"
              >
                Vazgeç
              </button>
              <button
                onClick={savePlayer}
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-[#14d99a] px-5 py-2.5 text-sm font-bold text-[#06281c] disabled:opacity-50"
              >
                <Save size={16} /> {saving ? "Kaydediliyor..." : "Kaydet"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
