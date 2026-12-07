"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Power,
  Settings2,
  Save,
  Play,
  TrendingUp,
  Percent,
  Target,
  FlaskConical,
} from "lucide-react";
import {
  Card,
  Badge,
  Spinner,
  EmptyState,
  PageHeader,
  Modal,
} from "@/components/ui";
import { formatTRY, formatNumber } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { Game } from "@/lib/types";

interface SimResult {
  rounds: number;
  wagered: number;
  paid: number;
  profit: number;
  actualRtp: number;
  wins: number;
}

export default function GamesPage() {
  const router = useRouter();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState<Game | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");

  const [editRtp, setEditRtp] = useState(96);
  const [editChance, setEditChance] = useState(40);
  const [editMin, setEditMin] = useState(10);
  const [editMax, setEditMax] = useState(10000);
  const [editVol, setEditVol] = useState("medium");

  // Simülasyon
  const [simGameId, setSimGameId] = useState<number>(0);
  const [simStake, setSimStake] = useState(100);
  const [simRounds, setSimRounds] = useState(1000);
  const [simResult, setSimResult] = useState<SimResult | null>(null);

  useEffect(() => {
    const u = getSession();
    if (u && u.role !== "admin") {
      router.replace("/panel");
      return;
    }
    fetch("/api/games")
      .then((r) => r.json())
      .then((d) => {
        setGames(d.games ?? []);
        if (d.games?.length) setSimGameId(d.games[0].id);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }, [router]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  async function toggleActive(g: Game) {
    const res = await fetch(`/api/games/${g.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !g.isActive }),
    });
    const data = await res.json();
    if (res.ok) {
      setGames((prev) => prev.map((x) => (x.id === g.id ? data.game : x)));
      flash(`${g.name} ${!g.isActive ? "yayına alındı" : "yayından kaldırıldı"}.`);
    }
  }

  function openEdit(g: Game) {
    setSelected(g);
    setEditRtp(g.rtp);
    setEditChance(g.winChance);
    setEditMin(g.minBet);
    setEditMax(g.maxBet);
    setEditVol(g.volatility);
  }

  async function saveGame() {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/games/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rtp: editRtp,
          winChance: editChance,
          minBet: editMin,
          maxBet: editMax,
          volatility: editVol,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Kaydedilemedi.");
      setGames((prev) => prev.map((g) => (g.id === data.game.id ? data.game : g)));
      setSelected(null);
      flash("Oyun oranları güncellendi.");
    } catch (e) {
      flash(e instanceof Error ? e.message : "Hata oluştu.");
    } finally {
      setSaving(false);
    }
  }

  function runSimulation() {
    const g = games.find((x) => x.id === simGameId);
    if (!g) return;
    const avgMult = g.rtp / g.winChance;
    let paid = 0;
    let wins = 0;
    for (let i = 0; i < simRounds; i++) {
      if (Math.random() * 100 < g.winChance) {
        wins++;
        paid += Math.round(simStake * avgMult * (0.6 + Math.random() * 1.1));
      }
    }
    const wagered = simStake * simRounds;
    setSimResult({
      rounds: simRounds,
      wagered,
      paid,
      profit: wagered - paid,
      actualRtp: wagered > 0 ? (paid / wagered) * 100 : 0,
      wins,
    });
  }

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(games.map((g) => g.category)))],
    [games]
  );
  const filtered = games.filter(
    (g) => category === "all" || g.category === category
  );
  const simGame = games.find((g) => g.id === simGameId);

  if (loading) return <Spinner label="Oyunlar yükleniyor..." />;

  return (
    <div>
      <PageHeader
        title="Oyunlar & Oranlar"
        description="Her oyunun kazanma/kaybetme ihtimalini, RTP oranını ve bahis limitlerini yönetin."
      />

      {toast && (
        <div className="slide-in mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-300">
          {toast}
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              category === c
                ? "bg-emerald-500 text-zinc-950"
                : "border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100"
            }`}
          >
            {c === "all" ? "Tüm Kategoriler" : c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((g) => {
          const houseEdge = 100 - g.rtp;
          const actualRtp =
            g.totalWagered > 0 ? (g.totalPaidOut / g.totalWagered) * 100 : 0;
          const profit = g.totalWagered - g.totalPaidOut;
          return (
            <Card key={g.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-extrabold text-zinc-950"
                    style={{ backgroundColor: g.color }}
                  >
                    {g.name.slice(0, 1)}
                  </div>
                  <div>
                    <p className="font-bold leading-tight text-zinc-50">{g.name}</p>
                    <p className="text-xs text-zinc-500">
                      {g.category} • {g.provider}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => toggleActive(g)}
                  className={`rounded-lg p-2 transition ${
                    g.isActive
                      ? "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
                      : "bg-zinc-800 text-zinc-500 hover:text-zinc-300"
                  }`}
                  title={g.isActive ? "Yayında — kapatmak için tıklayın" : "Kapalı — açmak için tıklayın"}
                >
                  <Power size={16} />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-zinc-950 px-2 py-2.5">
                  <p className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wide text-zinc-500">
                    <Percent size={10} /> RTP
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold tabular-nums text-zinc-50">
                    %{g.rtp.toFixed(1)}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-950 px-2 py-2.5">
                  <p className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wide text-zinc-500">
                    <Target size={10} /> Kazanma
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold tabular-nums text-emerald-400">
                    %{g.winChance.toFixed(0)}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-950 px-2 py-2.5">
                  <p className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wide text-zinc-500">
                    <TrendingUp size={10} /> Kasa Payı
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold tabular-nums text-amber-400">
                    %{houseEdge.toFixed(1)}
                  </p>
                </div>
              </div>

              {/* Kazanma / kaybetme çubuğu */}
              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-[11px] font-medium">
                  <span className="text-emerald-400">Oyuncu kazanır %{g.winChance.toFixed(0)}</span>
                  <span className="text-rose-400">Kasa kazanır %{(100 - g.winChance).toFixed(0)}</span>
                </div>
                <div className="flex h-2.5 overflow-hidden rounded-full">
                  <div className="bg-emerald-500" style={{ width: `${g.winChance}%` }} />
                  <div className="flex-1 bg-rose-500/70" />
                </div>
              </div>

              <div className="mt-4 space-y-1.5 text-xs text-zinc-500">
                <div className="flex justify-between">
                  <span>Toplam tur</span>
                  <span className="font-semibold tabular-nums text-zinc-300">{formatNumber(g.totalRounds)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Ciro / Ödenen</span>
                  <span className="font-semibold tabular-nums text-zinc-300">
                    {formatTRY(g.totalWagered)} / {formatTRY(g.totalPaidOut)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Gerçekleşen RTP</span>
                  <span className="font-semibold tabular-nums text-zinc-300">%{actualRtp.toFixed(1)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Oyun kârı</span>
                  <span className={`font-bold tabular-nums ${profit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {formatTRY(profit)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Bahis limiti</span>
                  <span className="font-semibold tabular-nums text-zinc-300">
                    {formatTRY(g.minBet)} — {formatTRY(g.maxBet)}
                  </span>
                </div>
              </div>

              <button
                onClick={() => openEdit(g)}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-emerald-500/50 hover:text-emerald-300"
              >
                <Settings2 size={15} /> Oranları Düzenle
              </button>
              {!g.isActive && (
                <p className="mt-2 text-center text-[11px] font-semibold text-rose-400">
                  Oyun şu an yayında değil
                </p>
              )}
            </Card>
          );
        })}
      </div>
      {filtered.length === 0 && <EmptyState text="Bu kategoride oyun bulunamadı." />}

      {/* Olasılık simülatörü */}
      <Card className="mt-6 p-5">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-violet-500/10 p-2 text-violet-400">
            <FlaskConical size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-zinc-100">Olasılık Simülatörü</h3>
            <p className="text-xs text-zinc-500">
              Mevcut RTP ve kazanma ihtimaliyle binlerce tur simüle edip kasa kârını test edin.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Oyun</label>
            <select
              value={simGameId}
              onChange={(e) => setSimGameId(parseInt(e.target.value, 10))}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
            >
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} (RTP %{g.rtp} • Şans %{g.winChance})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Tur Başı Bahis (TL)</label>
            <input
              type="number"
              value={simStake}
              onChange={(e) => setSimStake(parseInt(e.target.value || "0", 10))}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-500">Tur Sayısı</label>
            <select
              value={simRounds}
              onChange={(e) => setSimRounds(parseInt(e.target.value, 10))}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
            >
              <option value={100}>100 tur</option>
              <option value={1000}>1.000 tur</option>
              <option value={10000}>10.000 tur</option>
              <option value={50000}>50.000 tur</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={runSimulation}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
            >
              <Play size={15} /> Simülasyonu Çalıştır
            </button>
          </div>
        </div>

        {simResult && simGame && (
          <div className="slide-in mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              { l: "Toplam Ciro", v: formatTRY(simResult.wagered), c: "text-zinc-50" },
              { l: "Oyuncuya Ödenen", v: formatTRY(simResult.paid), c: "text-rose-400" },
              { l: "Kasa Kârı", v: formatTRY(simResult.profit), c: simResult.profit >= 0 ? "text-emerald-400" : "text-rose-400" },
              { l: "Gerçekleşen RTP", v: `%${simResult.actualRtp.toFixed(2)} (hedef %${simGame.rtp})`, c: "text-zinc-50" },
              { l: "Kazanan Tur", v: `${formatNumber(simResult.wins)} / ${formatNumber(simResult.rounds)}`, c: "text-zinc-50" },
            ].map((s) => (
              <div key={s.l} className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                <p className="text-[11px] uppercase tracking-wide text-zinc-500">{s.l}</p>
                <p className={`mt-1 text-base font-extrabold tabular-nums ${s.c}`}>{s.v}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Düzenleme modalı */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.name} — Oran Ayarları` : ""}
        wide
      >
        {selected && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold text-zinc-100">RTP — Oyuncuya Dönüş Oranı</label>
                <span className="rounded-lg bg-emerald-500/15 px-3 py-1 text-lg font-extrabold tabular-nums text-emerald-400">
                  %{editRtp.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={80}
                max={99.5}
                step={0.1}
                value={editRtp}
                onChange={(e) => setEditRtp(parseFloat(e.target.value))}
                className="mt-4 w-full"
              />
              <p className="mt-2 text-xs text-zinc-500">
                Uzun vadede her 100 TL cironun %{editRtp.toFixed(1)} kadarı oyuncuya geri döner,
                kasa payı <span className="font-bold text-amber-400">%{(100 - editRtp).toFixed(1)}</span> olur.
                Sektör standardı %94 — %97 aralığıdır.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold text-zinc-100">Baz Kazanma İhtimali</label>
                <span className="rounded-lg bg-sky-500/15 px-3 py-1 text-lg font-extrabold tabular-nums text-sky-400">
                  %{editChance.toFixed(0)}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={90}
                step={1}
                value={editChance}
                onChange={(e) => setEditChance(parseFloat(e.target.value))}
                className="mt-4 w-full"
              />
              <div className="mt-3 flex h-3 overflow-hidden rounded-full">
                <div className="bg-emerald-500 transition-all" style={{ width: `${editChance}%` }} />
                <div className="flex-1 bg-rose-500/70" />
              </div>
              <div className="mt-1.5 flex justify-between text-[11px] font-medium">
                <span className="text-emerald-400">Oyuncu kazanır %{editChance.toFixed(0)}</span>
                <span className="text-rose-400">Oyuncu kaybeder %{(100 - editChance).toFixed(0)}</span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-zinc-500">
                Ortalama kazanç çarpanı ≈{" "}
                <span className="font-bold text-zinc-200">
                  {(editRtp / editChance).toFixed(2)}x
                </span>{" "}
                olur (RTP ÷ kazanma şansı). Şansı düşürüp çarpanı yükseltmek oyunu
                daha volatil hale getirir; toplam RTP aynı kalır.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Min. Bahis (TL)
                </label>
                <input
                  type="number"
                  value={editMin}
                  onChange={(e) => setEditMin(parseInt(e.target.value || "0", 10))}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Maks. Bahis (TL)
                </label>
                <input
                  type="number"
                  value={editMax}
                  onChange={(e) => setEditMax(parseInt(e.target.value || "0", 10))}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Volatilite
                </label>
                <select
                  value={editVol}
                  onChange={(e) => setEditVol(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
                >
                  <option value="low">Düşük</option>
                  <option value="medium">Orta</option>
                  <option value="high">Yüksek</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl bg-zinc-950 px-4 py-3 text-xs leading-relaxed text-zinc-400">
              Beklenen kasa kârı: her{" "}
              <span className="font-bold text-zinc-100">{formatTRY(100000)}</span> ciroda
              yaklaşık{" "}
              <span className="font-bold text-emerald-400">
                {formatTRY((100000 * (100 - editRtp)) / 100)}
              </span>
              . Oyuncu bazlı ihtimal ayarları bu baz değerlerin üzerine çarpan olarak uygulanır.
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setSelected(null)}
                className="rounded-xl border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-300 transition hover:bg-zinc-800"
              >
                Vazgeç
              </button>
              <button
                onClick={saveGame}
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Save size={16} /> {saving ? "Kaydediliyor..." : "Oranları Kaydet"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <div className="mt-6">
        <Badge status="active" />
        <span className="ml-2 text-xs text-zinc-600">
          Değişiklikler yeni bahislerde anında etkili olur; geçmiş bahisler etkilenmez.
        </span>
      </div>
    </div>
  );
}
