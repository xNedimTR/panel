"use client";

import type { ReactNode } from "react";
import { X, Loader2 } from "lucide-react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-[#1a2740] bg-[#0e1628]/90 ${className}`}
    >
      {children}
    </div>
  );
}

export function Spinner({ label = "Yükleniyor..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-500">
      <Loader2 className="animate-spin text-[#14d99a]" size={28} />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <div className="py-14 text-center text-sm text-slate-500">{text}</div>;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`fade-in relative max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-[#243354] bg-[#10192c] shadow-2xl ${
          wide ? "max-w-2xl" : "max-w-md"
        }`}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-[#1a2740] bg-[#10192c] px-6 py-4">
          <h3 className="text-base font-bold text-white">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#1a2740] hover:text-white"
            aria-label="Kapat"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-300">{label}</label>
      {children}
    </div>
  );
}

export const inputCls =
  "w-full rounded-xl border border-[#243354] bg-[#0b1220] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none transition focus:border-[#14d99a]/50 focus:ring-2 focus:ring-[#14d99a]/15";

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    PAYMENT_NOTIFIED: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    APPROVED: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    REJECTED: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    PENDING_ADMIN_DISPATCH: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    PENDING_DISPATCH: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
    ASSIGNED_TO_GROUP: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    pending: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    approved: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    completed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    rejected: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    active: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    vip: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    suspended: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    passive: "bg-slate-500/15 text-slate-400 border-slate-500/30",
    matched: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    discrepancy: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    open: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    win: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    loss: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    low: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    high: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  };
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wide ${
        map[status] ?? "bg-slate-500/15 text-slate-300 border-slate-500/30"
      }`}
    >
      {status}
    </span>
  );
}

export function WaitBadge({
  from,
  until,
  live = false,
}: {
  from: string | Date | null;
  until?: string | Date | null;
  live?: boolean;
}) {
  if (!from) return <span className="text-slate-600">—</span>;
  const start = typeof from === "string" ? new Date(from) : from;
  const end = until
    ? typeof until === "string"
      ? new Date(until)
      : until
    : new Date();
  const mins = Math.max(0, Math.floor((end.getTime() - start.getTime()) / 60000));
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  const label = `${hours} sa ${rem} dk`;
  if (!live) {
    return <span className="text-xs tabular-nums text-slate-400">{label}</span>;
  }
  const hot = mins >= 10;
  const warm = mins >= 5;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
        hot
          ? "bg-rose-500/20 text-rose-300"
          : warm
            ? "bg-amber-500/20 text-amber-300"
            : "bg-slate-700/60 text-slate-300"
      }`}
    >
      ⏱ {label}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function StatCard({
  title,
  value,
  sub,
  icon,
  accent = "text-[#14d99a] bg-[#14d99a]/10",
}: {
  title: string;
  value: string;
  sub?: string;
  icon: ReactNode;
  accent?: string;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 truncate text-2xl font-bold tabular-nums text-white">{value}</p>
          {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
        </div>
        <div className={`rounded-xl p-2.5 ${accent}`}>{icon}</div>
      </div>
    </Card>
  );
}

export function Badge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    pending: "Bekliyor",
    approved: "Onaylandı",
    completed: "Tamamlandı",
    rejected: "Reddedildi",
    active: "Aktif",
    vip: "VIP",
    suspended: "Askıda",
    passive: "Pasif",
    matched: "Mutabık",
    discrepancy: "Fark Var",
    open: "Açık",
    win: "Kazandı",
    loss: "Kaybetti",
    low: "Düşük Risk",
    medium: "Orta Risk",
    high: "Yüksek Risk",
  };
  return <StatusPill status={labels[status] ?? status} />;
}
