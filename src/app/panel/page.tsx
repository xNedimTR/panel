"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Users,
  Landmark,
  TrendingUp,
  Dices,
} from "lucide-react";
import { Card, StatCard, Spinner, PageHeader, StatusPill } from "@/components/ui";
import { formatTRY, formatNumber } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { SessionUser, DepositRow, WithdrawalRow } from "@/lib/types";

interface Stats {
  kpis: {
    totalPlayers: number;
    poolBalance: number;
    poolTarget: number;
    pendingDepositsCount: number;
    pendingDepositsSum: number;
    pendingWithdrawalsCount: number;
    pendingWithdrawalsSum: number;
    todayDeposits: number;
    todayWithdrawals: number;
    ggr: number;
    totalWagered: number;
    totalWon: number;
    totalBets: number;
    activeGames: number;
  };
  chart7d: { day: string; deposits: number; withdrawals: number }[];
}

export default function OverviewPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [deps, setDeps] = useState<DepositRow[]>([]);
  const [wds, setWds] = useState<WithdrawalRow[]>([]);

  useEffect(() => {
    setUser(getSession());
    Promise.all([
      fetch("/api/stats").then((r) => r.json()),
      fetch("/api/deposits").then((r) => r.json()),
      fetch("/api/withdrawals").then((r) => r.json()),
    ]).then(([s, d, w]) => {
      setStats(s);
      setDeps(d.deposits ?? []);
      setWds(w.withdrawals ?? []);
    });
  }, []);

  if (!stats || !user) return <Spinner />;
  const k = stats.kpis;
  const isAdmin = user.role === "admin";
  const max = Math.max(
    1,
    ...stats.chart7d.map((d) => Math.max(d.deposits, d.withdrawals))
  );

  return (
    <div>
      <PageHeader
        title="Genel Özet"
        description="Günlük hacim, bekleyen kuyruklar ve grup doluluğu."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Bugünkü Yatırımlar"
          value={formatTRY(k.todayDeposits)}
          sub={`${k.pendingDepositsCount} canlı bekleyen`}
          icon={<ArrowDownLeft size={18} />}
        />
        <StatCard
          title="Bugünkü Çekimler"
          value={formatTRY(k.todayWithdrawals)}
          sub={`${k.pendingWithdrawalsCount} dağıtım / grupta`}
          icon={<ArrowUpRight size={18} />}
          accent="text-rose-400 bg-rose-500/10"
        />
        {isAdmin ? (
          <StatCard
            title="Çekim Havuzu"
            value={formatTRY(k.poolBalance)}
            sub={`Hedef ${formatTRY(k.poolTarget)}`}
            icon={<Landmark size={18} />}
            accent="text-violet-400 bg-violet-500/10"
          />
        ) : (
          <StatCard
            title="Net Akış (bugün)"
            value={formatTRY(k.todayDeposits - k.todayWithdrawals)}
            sub="Yatırım − Çekim"
            icon={<TrendingUp size={18} />}
            accent="text-amber-400 bg-amber-500/10"
          />
        )}
        <StatCard
          title="Aktif Oyuncular"
          value={formatNumber(k.totalPlayers)}
          sub={isAdmin ? `GGR ${formatTRY(k.ggr)}` : "Kayıtlı üye"}
          icon={<Users size={18} />}
          accent="text-sky-400 bg-sky-500/10"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <h3 className="text-sm font-bold text-white">Son 7 gün nakit akışı</h3>
          <div className="mt-6 flex h-48 items-end gap-4">
            {stats.chart7d.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-40 w-full items-end justify-center gap-1">
                  <div
                    className="w-3 rounded-t bg-[#14d99a] sm:w-4"
                    style={{ height: `${Math.max(4, (d.deposits / max) * 100)}%` }}
                  />
                  <div
                    className="w-3 rounded-t bg-rose-500 sm:w-4"
                    style={{ height: `${Math.max(4, (d.withdrawals / max) * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-500">{d.day}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="text-sm font-bold text-white">Hızlı masalar</h3>
          <div className="mt-4 space-y-2">
            {[
              { href: "/panel/yatirimlar", l: "Yatırım Masası", n: k.pendingDepositsCount },
              { href: "/panel/cekimler", l: "Çekim Masası", n: k.pendingWithdrawalsCount },
            ].map((x) => (
              <Link
                key={x.href}
                href={x.href}
                className="flex items-center justify-between rounded-xl border border-[#1a2740] bg-[#0b1220] px-4 py-3 text-sm hover:border-[#14d99a]/40"
              >
                <span className="text-slate-200">{x.l}</span>
                <span className="rounded-md bg-[#14d99a]/15 px-2 py-0.5 text-xs font-bold text-[#14d99a]">
                  {x.n}
                </span>
              </Link>
            ))}
            {isAdmin && (
              <Link
                href="/panel/oyunlar"
                className="flex items-center justify-between rounded-xl border border-[#1a2740] bg-[#0b1220] px-4 py-3 text-sm hover:border-[#14d99a]/40"
              >
                <span className="flex items-center gap-2 text-slate-200">
                  <Dices size={14} className="text-[#14d99a]" /> Oyun oranları
                </span>
              </Link>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="border-b border-[#1a2740] px-5 py-3 text-sm font-bold text-white">
            Son yatırımlar
          </div>
          <div className="divide-y divide-[#1a2740]/70">
            {deps.slice(0, 6).map((d) => (
              <div key={d.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-100">{d.playerName}</p>
                  <p className="text-[11px] text-slate-500">{d.orderId}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusPill status={d.status} />
                  <span className="text-sm font-bold tabular-nums text-[#14d99a]">
                    {formatTRY(d.amount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="overflow-hidden">
          <div className="border-b border-[#1a2740] px-5 py-3 text-sm font-bold text-white">
            Son çekimler
          </div>
          <div className="divide-y divide-[#1a2740]/70">
            {wds.slice(0, 6).map((d) => (
              <div key={d.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-100">{d.playerName}</p>
                  <p className="text-[11px] text-slate-500">{d.orderId}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusPill status={d.status} />
                  <span className="text-sm font-bold tabular-nums text-rose-300">
                    {formatTRY(d.amount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
