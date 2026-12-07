"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Radio,
  Play,
  Pause,
  Zap,
  TrendingUp,
  Percent,
  Wallet,
} from "lucide-react";
import {
  Card,
  Badge,
  Spinner,
  EmptyState,
  PageHeader,
} from "@/components/ui";
import { formatTRY, formatNumber, timeAgo } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { Bet, Game, Player } from "@/lib/types";

export default function LiveBetsPage() {
  const router = useRouter();
  const [bets, setBets] = useState<Bet[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  const [playerId, setPlayerId] = useState(0);
  const [gameId, setGameId] = useState(0);
  const [amount, setAmount] = useState(250);
  const [placing, setPlacing] = useState(false);
  const [lastResult, setLastResult] = useState<string>("");

  const [auto, setAuto] = useState(false);
  const autoRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const u = getSession();
    if (u && u.role !== "admin") {
      router.replace("/panel");
      return;
    }
    Promise.all([
      fetch("/api/bets").then((r) => r.json()),
      fetch("/api/players").then((r) => r.json()),
      fetch("/api/games").then((r) => r.json()),
    ])
      .then(([b, p, g]) => {
        setBets(b.bets ?? []);
        setPlayers(p.players ?? []);
        setGames(g.games ?? []);
        if (p.players?.length) setPlayerId(p.players[0].id);
        if (g.games?.length) setGameId(g.games[0].id);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }, [router]);

  useEffect(() => {
    if (auto) {
      autoRef.current = setInterval(() => {
        placeRandomBet();
      }, 3500);
    } else if (autoRef.current) {
      clearInterval(autoRef.current);
      autoRef.current = null;
    }
    return () => {
      if (autoRef.current) clearInterval(autoRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, players, games]);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  async function submitBet(pId: number, gId: number, amt: number, silent = false) {
    const res = await fetch("/api/bets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId: pId, gameId: gId, amount: amt }),
    });
    const data = await res.json();
    if (!res.ok) {
      if (!silent) flash(data.error ?? "Bahis yerleştirilemedi.");
      return null;
    }
    setBets((prev) => [data.bet, ...prev].slice(0, 60));
    setPlayers((prev) =>
      prev.map((p) => (p.id === pId ? { ...p, balance: data.newBalance } : p))
    );
    return data;
  }

  async function placeManual() {
    setPlacing(true);
    const data = await submitBet(playerId, gameId, amount);
    if (data) {
      const b = data.bet as Bet;
      setLastResult(
        b.outcome === "win"
          ? `KAZANDI — Etkin şans %${b.effectiveChance} tuttu, ${b.multiplier}x ile ${formatTRY(b.payout)} ödendi. Yeni bakiye: ${formatTRY(data.newBalance)}`
          : `KAYBETTİ — Etkin şans %${b.effectiveChance} tutmadı, ${formatTRY(b.amount)} kasada kaldı. Yeni bakiye: ${formatTRY(data.newBalance)}`
      );
    }
    setPlacing(false);
  }

  async function placeRandomBet() {
    const activePlayers = players.filter(
      (p) => p.status !== "suspended" && p.balance >= 100
    );
    const activeGames = games.filter((g) => g.isActive);
    if (!activePlayers.length || !activeGames.length) return;
    const p = activePlayers[Math.floor(Math.random() * activePlayers.length)];
    const g = activeGames[Math.floor(Math.random() * activeGames.length)];
    const amt = [50, 100, 250, 500, 1000][Math.floor(Math.random() * 5)];
    if (p.balance < amt) return;
    await submitBet(p.id, g.id, Math.min(amt, p.balance), true);
  }

  const selPlayer = players.find((p) => p.id === playerId);
  const selGame = games.find((g) => g.id === gameId);
  const effectiveChance =
    selPlayer && selGame
      ? Math.min(97, Math.max(1, selGame.winChance * (selPlayer.winChance / 45)))
      : 0;

  const sessionStats = {
    total: bets.length,
    wins: bets.filter((b) => b.outcome === "win").length,
    wagered: bets.reduce((s, b) => s + b.amount, 0),
    paid: bets.reduce((s, b) => s + b.payout, 0),
  };

  if (loading) return <Spinner label="Canlı bahis akışı yükleniyor..." />;

  return (
    <div>
      <PageHeader
        title="Canlı Bahisler"
        description="Gerçek zamanlı bahis akışı ve olasılık motoru test alanı. Oyuncu + oyun şans ayarlarının birleşimi burada çalışır."
      >
        <button
          onClick={() => setAuto(!auto)}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            auto
              ? "bg-rose-500 text-white hover:bg-rose-400"
              : "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
          }`}
        >
          {auto ? <Pause size={16} /> : <Play size={16} />}
          {auto ? "Otomatik Akışı Durdur" : "Otomatik Akışı Başlat"}
        </button>
      </PageHeader>

      {toast && (
        <div className="slide-in mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300">
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Bahis yerleştirme */}
        <Card className="h-fit p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-100">
            <Zap size={16} className="text-amber-400" /> Manuel Bahis Simülasyonu
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500">
            Seçtiğiniz oyuncu ve oyunla test bahsi yerleştirin. Sonuç; oyunun baz
            şansı ile oyuncunun kişisel kazanma ihtimalinin çarpımıyla belirlenir.
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Oyuncu
              </label>
              <select
                value={playerId}
                onChange={(e) => setPlayerId(parseInt(e.target.value, 10))}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.username} — Bakiye {formatTRY(p.balance)} — Şans %{p.winChance}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Oyun
              </label>
              <select
                value={gameId}
                onChange={(e) => setGameId(parseInt(e.target.value, 10))}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
              >
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} — RTP %{g.rtp} — Baz Şans %{g.winChance}
                    {g.isActive ? "" : " (Kapalı)"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Bahis Tutarı (TL)
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(parseInt(e.target.value || "0", 10))}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm font-bold tabular-nums text-zinc-100 outline-none focus:border-emerald-500/60"
              />
              <div className="mt-2 flex gap-2">
                {[100, 250, 500, 1000, 5000].map((a) => (
                  <button
                    key={a}
                    onClick={() => setAmount(a)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      amount === a
                        ? "bg-emerald-500 text-zinc-950"
                        : "border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-100"
                    }`}
                  >
                    {formatNumber(a)}
                  </button>
                ))}
              </div>
            </div>

            {selPlayer && selGame && (
              <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs">
                <div className="flex justify-between">
                  <span className="flex items-center gap-1.5 text-zinc-500">
                    <Percent size={12} /> Oyunun baz kazanma şansı
                  </span>
                  <span className="font-bold tabular-nums text-zinc-200">%{selGame.winChance}</span>
                </div>
                <div className="flex justify-between">
                  <span className="flex items-center gap-1.5 text-zinc-500">
                    <Wallet size={12} /> Oyuncunun kişisel şansı
                  </span>
                  <span className="font-bold tabular-nums text-zinc-200">%{selPlayer.winChance}</span>
                </div>
                <div className="flex justify-between border-t border-zinc-800 pt-2">
                  <span className="font-semibold text-zinc-300">Etkin kazanma ihtimali</span>
                  <span className="text-sm font-extrabold tabular-nums text-emerald-400">
                    %{effectiveChance.toFixed(1)}
                  </span>
                </div>
                <div className="flex h-2 overflow-hidden rounded-full">
                  <div className="bg-emerald-500 transition-all" style={{ width: `${effectiveChance}%` }} />
                  <div className="flex-1 bg-rose-500/70" />
                </div>
              </div>
            )}

            <button
              onClick={placeManual}
              disabled={placing}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <Zap size={16} /> {placing ? "Bahis Oynanıyor..." : "Bahsi Yerleştir"}
            </button>

            {lastResult && (
              <div
                className={`slide-in rounded-xl border px-4 py-3 text-xs font-semibold leading-relaxed ${
                  lastResult.startsWith("KAZANDI")
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                }`}
              >
                {lastResult}
              </div>
            )}
          </div>
        </Card>

        {/* Akış */}
        <Card className="overflow-hidden xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-100">
              <Radio size={16} className="text-emerald-400" />
              Bahis Akışı
              <span className="live-dot h-2 w-2 rounded-full bg-emerald-400" />
            </h3>
            <div className="flex gap-4 text-xs text-zinc-500">
              <span>
                Toplam: <span className="font-bold text-zinc-200">{sessionStats.total}</span>
              </span>
              <span>
                Kazanan:{" "}
                <span className="font-bold text-emerald-400">{sessionStats.wins}</span>
              </span>
              <span className="flex items-center gap-1">
                <TrendingUp size={12} />
                Kasa Net:{" "}
                <span
                  className={`font-bold tabular-nums ${
                    sessionStats.wagered - sessionStats.paid >= 0
                      ? "text-emerald-400"
                      : "text-rose-400"
                  }`}
                >
                  {formatTRY(sessionStats.wagered - sessionStats.paid)}
                </span>
              </span>
            </div>
          </div>
          <div className="max-h-[720px] overflow-y-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="sticky top-0 bg-zinc-900">
                <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-3 font-semibold">Oyuncu</th>
                  <th className="px-5 py-3 font-semibold">Oyun</th>
                  <th className="px-5 py-3 font-semibold">Bahis</th>
                  <th className="px-5 py-3 font-semibold">Etkin Şans</th>
                  <th className="px-5 py-3 font-semibold">Sonuç</th>
                  <th className="px-5 py-3 font-semibold">Ödeme</th>
                  <th className="px-5 py-3 font-semibold">Zaman</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {bets.map((b) => (
                  <tr key={b.id} className="transition hover:bg-zinc-800/30">
                    <td className="px-5 py-3 font-semibold text-zinc-100">{b.playerUsername}</td>
                    <td className="px-5 py-3 text-zinc-400">{b.gameName}</td>
                    <td className="px-5 py-3 font-semibold tabular-nums text-zinc-200">
                      {formatTRY(b.amount)}
                    </td>
                    <td className="px-5 py-3 tabular-nums text-zinc-400">
                      %{b.effectiveChance}
                    </td>
                    <td className="px-5 py-3">
                      <Badge status={b.outcome} />
                      {b.outcome === "win" && (
                        <span className="ml-2 text-xs font-semibold tabular-nums text-zinc-400">
                          {b.multiplier}x
                        </span>
                      )}
                    </td>
                    <td
                      className={`px-5 py-3 font-bold tabular-nums ${
                        b.outcome === "win" ? "text-emerald-400" : "text-zinc-600"
                      }`}
                    >
                      {b.outcome === "win" ? formatTRY(b.payout) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-zinc-500">
                      {timeAgo(b.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {bets.length === 0 && <EmptyState text="Henüz bahis yok." />}
          </div>
        </Card>
      </div>
    </div>
  );
}
