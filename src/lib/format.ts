export function formatTRY(n: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n || 0);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("tr-TR").format(n || 0);
}

export function formatDateTime(d: string | Date | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDate(d: string | Date | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatWait(
  from: string | Date | null | undefined,
  until?: string | Date | null
): string {
  if (!from) return "—";
  const start = typeof from === "string" ? new Date(from) : from;
  const end = until
    ? typeof until === "string"
      ? new Date(until)
      : until
    : new Date();
  const mins = Math.max(0, Math.floor((end.getTime() - start.getTime()) / 60000));
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hours} sa ${rem} dk`;
}

export function waitMinutes(
  from: string | Date | null | undefined,
  until?: string | Date | null
): number {
  if (!from) return 0;
  const start = typeof from === "string" ? new Date(from) : from;
  const end = until
    ? typeof until === "string"
      ? new Date(until)
      : until
    : new Date();
  return Math.max(0, Math.floor((end.getTime() - start.getTime()) / 60000));
}

export function timeAgo(d: string | Date | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "şimdi";
  if (mins < 60) return `${mins} dk önce`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} sa önce`;
  return `${Math.floor(hours / 24)} gün önce`;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function maskIban(iban: string): string {
  const clean = (iban || "").replace(/\s/g, "");
  if (clean.length < 8) return iban || "—";
  return `${clean.slice(0, 6)}••••${clean.slice(-4)}`;
}

export function makeOrderId(prefix: "dp" | "wd" | "man"): string {
  const hex = Math.random().toString(16).slice(2, 8);
  return `tx-${prefix}-${Date.now()}-${hex}`;
}
