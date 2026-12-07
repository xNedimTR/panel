"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Search, ScrollText } from "lucide-react";
import { Card, Spinner, EmptyState } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { AuditLogEntry } from "@/lib/types";

export default function AuditLogPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  useEffect(() => {
    const u = getSession();
    if (u && u.role !== "admin") {
      router.replace("/panel/yatirimlar");
      return;
    }
    load();
  }, [router]);

  function load() {
    fetch("/api/security/audit")
      .then((r) => r.json())
      .then((d) => setLogs(d.logs ?? []))
      .catch(() => null)
      .finally(() => setLoading(false));
  }

  const filtered = logs.filter((l) => {
    const s = q.toLowerCase();
    return (
      !s ||
      l.actor.toLowerCase().includes(s) ||
      l.action.toLowerCase().includes(s) ||
      l.target.toLowerCase().includes(s) ||
      l.details.toLowerCase().includes(s)
    );
  });

  if (loading) return <Spinner label="Denetim günlüğü yükleniyor..." />;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14d99a]/10 text-[#14d99a]">
            <ScrollText size={19} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Denetim Günlüğü</h1>
            <p className="mt-1 text-sm text-slate-500">
              Kim, ne zaman, hangi işlemi yaptı — sistemdeki tüm kritik aksiyonların değiştirilemez kaydı.
            </p>
          </div>
        </div>
        <button
          onClick={() => load()}
          className="flex items-center gap-1.5 rounded-xl border border-[#243354] bg-[#10192c] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
        >
          <RefreshCw size={13} /> Yenile
        </button>
      </div>

      <div className="relative mb-4">
        <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Yetkili, aksiyon, hedef veya detay ara..."
          className="w-full rounded-2xl border border-[#1a2740] bg-[#0e1628] py-3 pl-11 pr-4 text-sm text-white placeholder:text-slate-600 outline-none focus:border-[#14d99a]/40"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Tarih</th>
                <th className="px-5 py-3">Yetkili</th>
                <th className="px-5 py-3">Aksiyon</th>
                <th className="px-5 py-3">Hedef</th>
                <th className="px-5 py-3">Detay</th>
                <th className="px-5 py-3">IP</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-b border-[#1a2740]/70 hover:bg-white/[0.02]">
                  <td className="whitespace-nowrap px-5 py-3 text-xs tabular-nums text-slate-400">
                    {formatDateTime(l.createdAt)}
                  </td>
                  <td className="px-5 py-3 font-semibold text-white">{l.actor}</td>
                  <td className="px-5 py-3">
                    <span className="rounded-md border border-[#243354] bg-[#0b1220] px-2 py-0.5 font-mono text-[10px] font-bold text-[#14d99a]">
                      {l.action}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-amber-300">{l.target || "—"}</td>
                  <td className="px-5 py-3 text-xs text-slate-300">{l.details}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">{l.ipAddress}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <EmptyState text="Denetim kaydı bulunamadı." />}
        </div>
      </Card>
    </div>
  );
}
