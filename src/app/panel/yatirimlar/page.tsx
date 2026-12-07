"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  ArrowRightLeft,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  Card,
  Spinner,
  EmptyState,
  Modal,
  StatusPill,
  WaitBadge,
  Field,
  inputCls,
} from "@/components/ui";
import { formatTRY, formatDateTime, waitMinutes } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { DepositRow, Group, BankAccount, SessionUser } from "@/lib/types";

type Tab = "live" | "approved" | "rejected";

export default function DepositDeskPage() {
  const [rows, setRows] = useState<DepositRow[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("live");
  const [q, setQ] = useState("");
  const [tick, setTick] = useState(0);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [userName, setUserName] = useState("");
  const [toast, setToast] = useState("");
  const isAdmin = user?.role === "admin";

  const [assignRow, setAssignRow] = useState<DepositRow | null>(null);
  const [assignGroup, setAssignGroup] = useState(0);
  const [detail, setDetail] = useState<DepositRow | null>(null);
  const [statusRow, setStatusRow] = useState<DepositRow | null>(null);
  const [rejectRow, setRejectRow] = useState<DepositRow | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const u = getSession();
    if (u) {
      setUser(u);
      setUserName(u.name);
    }
    load();
    const t = setInterval(() => {
      load(true);
      setTick((n) => n + 1);
    }, 3000);
    return () => clearInterval(t);
  }, []);

  function load(silent = false) {
    Promise.all([
      fetch("/api/deposits").then((r) => r.json()),
      fetch("/api/groups").then((r) => r.json()),
    ])
      .then(([d, g]) => {
        setRows(d.deposits ?? []);
        setGroups(g.groups ?? []);
        setAccounts(g.accounts ?? []);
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

  async function patch(id: number, body: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/deposits/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...body,
          processedBy: userName,
          requesterRole: user?.role ?? "employee",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash("İşlem güncellendi.");
      setAssignRow(null);
      setRejectRow(null);
      setDetail(null);
      setStatusRow(null);
      load(true);
    } catch (e) {
      flash(e instanceof Error ? e.message : "Hata");
    } finally {
      setBusy(false);
    }
  }

  const counts = useMemo(
    () => ({
      live: rows.filter((r) => r.status === "PAYMENT_NOTIFIED").length,
      approved: rows.filter((r) => r.status === "APPROVED").length,
      rejected: rows.filter(
        (r) => r.status === "REJECTED" || r.status === "TIMEOUT"
      ).length,
    }),
    [rows]
  );

  const sla = useMemo(() => {
    const live = rows.filter((r) => r.status === "PAYMENT_NOTIFIED");
    return {
      m5: live.filter((r) => waitMinutes(r.createdAt) >= 5).length,
      m10: live.filter((r) => waitMinutes(r.createdAt) >= 10).length,
    };
  }, [rows, tick]);

  const filtered = rows.filter((r) => {
    const inTab =
      tab === "live"
        ? r.status === "PAYMENT_NOTIFIED"
        : tab === "approved"
          ? r.status === "APPROVED"
          : r.status === "REJECTED" || r.status === "TIMEOUT";
    const s = q.toLowerCase();
    const match =
      !s ||
      r.orderId.toLowerCase().includes(s) ||
      r.playerName.toLowerCase().includes(s) ||
      r.playerUsername.toLowerCase().includes(s) ||
      (r.accountIban ?? "").toLowerCase().includes(s) ||
      r.brandName.toLowerCase().includes(s);
    return inTab && match;
  });

  if (loading) return <Spinner label="Yatırım masası yükleniyor..." />;

  return (
    <div>
      {toast && (
        <div className="fade-in mb-3 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-2.5 text-sm text-[#14d99a]">
          {toast}
        </div>
      )}

      <Card className="mb-4 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="live-dot h-2.5 w-2.5 rounded-full bg-[#14d99a]" />
              <h1 className="text-lg font-bold text-white">
                Yatırım Masası{" "}
                <span className="font-medium text-slate-500">(Deposit Desk)</span>
              </h1>
              <span className="rounded-md bg-[#14d99a]/15 px-2 py-0.5 text-[11px] font-bold text-[#14d99a]">
                {counts.live} Bekleyen
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {isAdmin
                ? "Gelen yatırım taleplerini canlı izleyin, onaylayın veya alt gruplara aktarın."
                : "Gelen yatırım taleplerini canlı izleyin ve onaylayın."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-[#0b1220] px-2.5 py-1 text-[11px] font-semibold text-amber-300">
              ● 5+ dk {sla.m5}
            </span>
            <span className="rounded-lg bg-[#0b1220] px-2.5 py-1 text-[11px] font-semibold text-rose-300">
              ● 10+ dk {sla.m10}
            </span>
            <span className="rounded-lg border border-[#243354] bg-[#0b1220] px-2.5 py-1 text-[11px] text-slate-400">
              Oto-Yenileme: <span className="font-bold text-[#14d99a]">3 sn</span>
            </span>
            <button
              onClick={() => load()}
              className="flex items-center gap-1.5 rounded-lg border border-[#243354] bg-[#10192c] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              <RefreshCw size={13} /> Yenile
            </button>
          </div>
        </div>
      </Card>

      <div className="relative mb-4">
        <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Sipariş ID, müşteri adı, marka veya atanan IBAN ile ara..."
          className="w-full rounded-2xl border border-[#1a2740] bg-[#0e1628] py-3 pl-11 pr-4 text-sm text-white placeholder:text-slate-600 outline-none focus:border-[#14d99a]/40"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap gap-1.5 border-b border-[#1a2740] p-3">
          {(
            [
              { id: "live" as const, n: "1. Canlı Bekleyenler", c: counts.live, icon: Clock, active: "bg-amber-500/15 text-amber-200 border-amber-500/30" },
              { id: "approved" as const, n: "2. Onaylananlar", c: counts.approved, icon: CheckCircle2, active: "bg-emerald-500/15 text-emerald-200 border-emerald-500/30" },
              { id: "rejected" as const, n: "3. Reddedilen / Zaman Aşımı", c: counts.rejected, icon: XCircle, active: "bg-rose-500/15 text-rose-200 border-rose-500/30" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? t.active
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <t.icon size={13} />
              {t.n}
              <span className="rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]">{t.c}</span>
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Sipariş ID</th>
                <th className="px-4 py-3">Marka / Saha</th>
                <th className="px-4 py-3">Müşteri</th>
                <th className="px-4 py-3">Tutar</th>
                <th className="px-4 py-3">Atanan Alt Grup</th>
                <th className="px-4 py-3">Atanan Hesap &amp; IBAN</th>
                <th className="px-4 py-3">Bekleme</th>
                <th className="px-4 py-3">Durum</th>
                <th className="px-4 py-3 text-right">Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const hot = r.status === "PAYMENT_NOTIFIED" && waitMinutes(r.createdAt) >= 10;
                return (
                  <tr
                    key={r.id}
                    className={`border-b border-[#1a2740]/70 hover:bg-white/[0.02] ${
                      hot ? "border-l-2 border-l-rose-500 bg-rose-500/[0.04]" : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      <p className="font-mono text-[12px] font-semibold text-[#14d99a]">{r.orderId}</p>
                      <p className="text-[11px] text-slate-500">{formatDateTime(r.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{r.brandName}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-100">{r.playerName}</p>
                      <p className="text-[11px] text-slate-500">
                        @{r.playerUsername} · IP {r.customerIp}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums text-white">
                      {formatTRY(r.amount)}
                    </td>
                    <td className="px-4 py-3">
                      {r.groupName ? (
                        <span className="rounded-md border border-[#243354] bg-[#0b1220] px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                          {r.groupName}
                        </span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r.accountIban ? (
                        <p className="text-[12px] text-slate-300">
                          {r.accountBank} ·{" "}
                          <span className="font-mono text-amber-300/90">
                            {r.accountIban.slice(0, 16)}...
                          </span>
                        </p>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <WaitBadge
                        from={r.createdAt}
                        until={r.processedAt}
                        live={r.status === "PAYMENT_NOTIFIED"}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => setStatusRow(r)} className="cursor-pointer">
                        <StatusPill status={r.status} />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {r.status === "PAYMENT_NOTIFIED" && (
                          <>
                            {isAdmin && (
                              <button
                                onClick={() => {
                                  setAssignRow(r);
                                  setAssignGroup(r.groupId ?? groups[0]?.id ?? 0);
                                }}
                                className="flex items-center gap-1 rounded-lg bg-amber-500/90 px-2.5 py-1.5 text-[11px] font-bold text-zinc-950 hover:bg-amber-400"
                              >
                                <ArrowRightLeft size={12} /> Aktar
                              </button>
                            )}
                            <button
                              onClick={() => patch(r.id, { action: "approve" })}
                              className="rounded-lg bg-[#14d99a] px-2.5 py-1.5 text-[11px] font-bold text-[#06281c] hover:bg-[#2ee7ad]"
                            >
                              Onayla
                            </button>
                            <button
                              onClick={() => {
                                setRejectRow(r);
                                setReason("");
                              }}
                              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-300"
                            >
                              Reddet
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => setDetail(r)}
                          className="rounded-lg border border-[#243354] bg-[#10192c] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white"
                        >
                          Detay
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && <EmptyState text="Bu sekmede kayıt yok." />}
        </div>
      </Card>

      {/* Aktar */}
      <Modal
        open={!!assignRow}
        onClose={() => setAssignRow(null)}
        title="Alt Gruba Aktar"
      >
        {assignRow && (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              <span className="font-semibold text-white">{assignRow.playerName}</span>{" "}
              siparişi şu an{" "}
              <span className="text-[#14d99a]">{assignRow.groupName ?? "atanmamış"}</span>{" "}
              grubunda. Farklı bir gruba taşıyabilirsiniz.
            </p>
            <Field label="Hedef alt grup">
              <select
                value={assignGroup}
                onChange={(e) => setAssignGroup(parseInt(e.target.value, 10))}
                className={inputCls}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} (komisyon %{g.commissionRate})
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setAssignRow(null)}
                className="rounded-xl border border-[#243354] px-4 py-2 text-sm text-slate-300"
              >
                Vazgeç
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  patch(assignRow.id, { action: "assign", groupId: assignGroup })
                }
                className="rounded-xl bg-[#14d99a] px-4 py-2 text-sm font-bold text-[#06281c]"
              >
                Aktar
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Durum */}
      <Modal
        open={!!statusRow}
        onClose={() => setStatusRow(null)}
        title="Yatırım Durumu"
      >
        {statusRow && (
          <div className="space-y-3 text-sm">
            <Row k="Ad Soyad" v={statusRow.playerName} />
            <Row k="Kullanıcı" v={`@${statusRow.playerUsername}`} />
            <Row k="Yatırılan tutar" v={formatTRY(statusRow.amount)} />
            <Row k="Gönderen banka" v={statusRow.senderBank || "—"} />
            <Row k="Atanan grup" v={statusRow.groupName ?? "Atanmadı"} />
            <Row
              k="Grubun bu işlemden kazancı"
              v={formatTRY(statusRow.groupCommission)}
            />
            <Row k="Alıcı IBAN" v={statusRow.accountIban ?? "—"} />
            <Row k="Alıcı hesap" v={statusRow.accountHolder ?? "—"} />
            <Row k="Durum" v={statusRow.status} />
          </div>
        )}
      </Modal>

      {/* Detay */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Sipariş Detayı" wide>
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Row k="Sipariş ID" v={detail.orderId} />
              <Row k="Marka" v={detail.brandName} />
              <Row k="Ad Soyad" v={detail.playerName} />
              <Row k="Kullanıcı" v={`@${detail.playerUsername}`} />
              <Row k="Tutar" v={formatTRY(detail.amount)} />
              <Row k="Yöntem" v={detail.method} />
              <Row k="Gönderen banka" v={detail.senderBank || "—"} />
              <Row k="Müşteri IP" v={detail.customerIp} />
              <Row k="Atanan grup" v={detail.groupName ?? "—"} />
              <Row k="Grup kazancı" v={formatTRY(detail.groupCommission)} />
              <Row k="Alıcı banka" v={detail.accountBank ?? "—"} />
              <Row k="Alıcı IBAN" v={detail.accountIban ?? "—"} />
              <Row
                k="Bekleme süresi"
                v={
                  detail.processedAt
                    ? `${Math.floor(waitMinutes(detail.createdAt, detail.processedAt))} dk (${waitMinutes(detail.createdAt, detail.processedAt)} dk)`
                    : `${waitMinutes(detail.createdAt)} dk`
                }
              />
              <Row k="Durum" v={detail.status} />
              {detail.rejectReason && <Row k="Red gerekçesi" v={detail.rejectReason} />}
              {detail.processedBy && <Row k="İşleyen" v={detail.processedBy} />}
              {detail.isManual && <Row k="Kaynak" v="Manuel işlem (kurucu)" />}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!rejectRow} onClose={() => setRejectRow(null)} title="Yatırımı Reddet">
        {rejectRow && (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              {rejectRow.playerName} — {formatTRY(rejectRow.amount)}
            </p>
            <Field label="Red gerekçesi">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                className={inputCls}
                placeholder="Örn: Dekont tutarı uyuşmuyor..."
              />
            </Field>
            <button
              disabled={busy || !reason.trim()}
              onClick={() =>
                patch(rejectRow.id, { action: "reject", reason })
              }
              className="w-full rounded-xl bg-rose-500 py-2.5 text-sm font-bold text-white disabled:opacity-40"
            >
              Reddet
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-lg border border-[#1a2740] bg-[#0b1220] px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-slate-500">{k}</p>
      <p className="mt-0.5 break-all font-medium text-slate-100">{v}</p>
    </div>
  );
}
