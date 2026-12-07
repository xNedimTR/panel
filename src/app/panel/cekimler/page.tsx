"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  ArrowRightLeft,
  Clock,
  CheckCircle2,
  FileText,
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
import type { WithdrawalRow, Group, SessionUser } from "@/lib/types";

type Tab = "pool" | "assigned" | "done";

export default function WithdrawalDeskPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [rows, setRows] = useState<WithdrawalRow[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("pool");
  const [q, setQ] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  const [assignRow, setAssignRow] = useState<WithdrawalRow | null>(null);
  const [assignGroup, setAssignGroup] = useState(0);
  const [detail, setDetail] = useState<WithdrawalRow | null>(null);
  const [dekontRow, setDekontRow] = useState<WithdrawalRow | null>(null);
  const [dekontRef, setDekontRef] = useState("");
  const [dekontFile, setDekontFile] = useState("");
  const [rejectRow, setRejectRow] = useState<WithdrawalRow | null>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    const u = getSession();
    setUser(u);
    if (u?.role !== "admin") setTab("assigned");
    load();
    const t = setInterval(() => load(true), 3000);
    return () => clearInterval(t);
  }, []);

  function load(silent = false) {
    Promise.all([
      fetch("/api/withdrawals").then((r) => r.json()),
      fetch("/api/groups").then((r) => r.json()),
    ])
      .then(([d, g]) => {
        setRows(d.withdrawals ?? []);
        setGroups(g.groups ?? []);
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
      const res = await fetch(`/api/withdrawals/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...body,
          processedBy: user?.name,
          requesterRole: user?.role ?? "employee",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash("İşlem güncellendi.");
      setAssignRow(null);
      setDekontRow(null);
      setRejectRow(null);
      setDetail(null);
      load(true);
    } catch (e) {
      flash(e instanceof Error ? e.message : "Hata");
    } finally {
      setBusy(false);
    }
  }

  const isAdmin = user?.role === "admin";
  const poolRows = rows.filter(
    (r) =>
      r.status === "PENDING_ADMIN_DISPATCH" || r.status === "PENDING_DISPATCH"
  );
  const assignedRows = rows.filter((r) => r.status === "ASSIGNED_TO_GROUP");
  const doneRows = rows.filter(
    (r) => r.status === "APPROVED" || r.status === "REJECTED"
  );

  const sla = {
    m5: poolRows.filter((r) => waitMinutes(r.createdAt) >= 5).length,
    m10: poolRows.filter((r) => waitMinutes(r.createdAt) >= 10).length,
    ret: poolRows.filter((r) => r.returnedFromGroup).length,
  };

  const list =
    tab === "pool" ? poolRows : tab === "assigned" ? assignedRows : doneRows;
  const filtered = list.filter((r) => {
    const s = q.toLowerCase();
    return (
      !s ||
      r.orderId.toLowerCase().includes(s) ||
      r.playerName.toLowerCase().includes(s) ||
      r.customerIban.toLowerCase().includes(s)
    );
  });

  if (loading || !user) return <Spinner label="Çekim masası yükleniyor..." />;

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
              <span className="h-2.5 w-2.5 rounded-full bg-violet-400" />
              <h1 className="text-lg font-bold text-white">
                Çekim Masası{" "}
                <span className="font-medium text-slate-500">(Withdrawal Desk)</span>
              </h1>
              {isAdmin && (
                <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-[11px] font-bold text-violet-300">
                  {poolRows.length} Dağıtım Bekliyor
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Sitelerden düşen çekim taleplerini alt gruplara dağıtın ve dekontları denetleyin.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <>
                <span className="rounded-lg bg-[#0b1220] px-2.5 py-1 text-[11px] font-semibold text-amber-300">
                  ● 5+ dk {sla.m5}
                </span>
                <span className="rounded-lg bg-[#0b1220] px-2.5 py-1 text-[11px] font-semibold text-rose-300">
                  ● 10+ dk {sla.m10}
                </span>
                <span className="rounded-lg bg-[#0b1220] px-2.5 py-1 text-[11px] font-semibold text-violet-300">
                  ● Gruptan iade {sla.ret}
                </span>
              </>
            )}
            <span className="rounded-lg border border-[#243354] bg-[#0b1220] px-2.5 py-1 text-[11px] text-slate-400">
              Oto-Yenileme: <span className="font-bold text-[#14d99a]">3 sn</span>
            </span>
            <button
              onClick={() => load()}
              className="flex items-center gap-1.5 rounded-lg border border-[#243354] bg-[#10192c] px-3 py-1.5 text-xs font-medium text-slate-300"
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
          placeholder="İşlem ID, müşteri adı veya IBAN ile ara..."
          className="w-full rounded-2xl border border-[#1a2740] bg-[#0e1628] py-3 pl-11 pr-4 text-sm text-white placeholder:text-slate-600 outline-none focus:border-[#14d99a]/40"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap gap-1.5 border-b border-[#1a2740] p-3">
          {isAdmin && (
            <TabBtn
              active={tab === "pool"}
              onClick={() => setTab("pool")}
              label="1. Dağıtım Bekleyenler (Admin Havuzu)"
              count={poolRows.length}
              cls="bg-violet-500/15 text-violet-200 border-violet-500/30"
            />
          )}
          <TabBtn
            active={tab === "assigned"}
            onClick={() => setTab("assigned")}
            label="2. Gruba Aktarılanlar"
            count={assignedRows.length}
            cls="bg-sky-500/15 text-sky-200 border-sky-500/30"
          />
          <TabBtn
            active={tab === "done"}
            onClick={() => setTab("done")}
            label="3. Tamamlanan / Dekontlu Çekimler"
            count={doneRows.length}
            cls="bg-emerald-500/15 text-emerald-200 border-emerald-500/30"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">İşlem ID</th>
                <th className="px-4 py-3">Marka</th>
                <th className="px-4 py-3">Üye Bilgisi</th>
                <th className="px-4 py-3">Tutar</th>
                <th className="px-4 py-3">Müşteri Çekim IBAN &amp; Banka</th>
                <th className="px-4 py-3">Atanan Alt Grup</th>
                <th className="px-4 py-3">Bekleme</th>
                <th className="px-4 py-3">Durum</th>
                <th className="px-4 py-3 text-right">Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const inPool =
                  r.status === "PENDING_ADMIN_DISPATCH" ||
                  r.status === "PENDING_DISPATCH";
                return (
                  <tr
                    key={r.id}
                    className={`border-b border-[#1a2740]/70 hover:bg-white/[0.02] ${
                      inPool ? "border-l-2 border-l-violet-500 bg-violet-500/[0.04]" : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      <p className="font-mono text-[12px] font-semibold text-violet-300">
                        {r.orderId}
                      </p>
                      <p className="text-[11px] text-slate-500">{formatDateTime(r.createdAt)}</p>
                      {r.returnedFromGroup && (
                        <span className="mt-1 inline-block rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-300">
                          gruptan iade: {r.returnedFromGroup}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{r.brandName}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-100">{r.playerName}</p>
                      <p className="text-[11px] text-slate-500">IP {r.customerIp}</p>
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums text-white">
                      {formatTRY(r.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-[12px] text-amber-300/90">
                        {r.customerIban.slice(0, 18)}...
                      </p>
                      <p className="text-[11px] text-slate-500">{r.customerBank}</p>
                    </td>
                    <td className="px-4 py-3">
                      {r.groupName ? (
                        <span className="rounded-md border border-[#243354] bg-[#0b1220] px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                          {r.groupName}
                        </span>
                      ) : (
                        <span className="text-slate-600">— Havuzda —</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <WaitBadge
                        from={r.createdAt}
                        until={r.processedAt}
                        live={r.status !== "APPROVED" && r.status !== "REJECTED"}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={r.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {isAdmin && inPool && (
                          <button
                            onClick={() => {
                              setAssignRow(r);
                              setAssignGroup(groups[0]?.id ?? 0);
                            }}
                            className="flex items-center gap-1 rounded-lg bg-violet-500 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-violet-400"
                          >
                            <ArrowRightLeft size={12} /> Gruba Aktar
                          </button>
                        )}
                        {r.status === "ASSIGNED_TO_GROUP" && isAdmin && (
                          <button
                            onClick={() => {
                              setAssignRow(r);
                              setAssignGroup(r.groupId ?? groups[0]?.id ?? 0);
                            }}
                            className="rounded-lg bg-amber-500/90 px-2.5 py-1.5 text-[11px] font-bold text-zinc-950"
                          >
                            Grubu Değiştir
                          </button>
                        )}
                        {r.status === "ASSIGNED_TO_GROUP" && (
                          <>
                            <button
                              onClick={() => {
                                setDekontRow(r);
                                setDekontRef(r.dekontRef);
                                setDekontFile(r.dekontFileName);
                              }}
                              className="flex items-center gap-1 rounded-lg border border-[#14d99a]/40 bg-[#14d99a]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#14d99a]"
                            >
                              <FileText size={12} /> Dekont
                            </button>
                            <button
                              disabled={!r.dekontAttached}
                              title={
                                r.dekontAttached
                                  ? "Onayla"
                                  : "Dekont eklenmeden onaylanamaz"
                              }
                              onClick={() => patch(r.id, { action: "approve" })}
                              className="rounded-lg bg-[#14d99a] px-2.5 py-1.5 text-[11px] font-bold text-[#06281c] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              Onayla
                            </button>
                            <button
                              onClick={() => {
                                setRejectRow(r);
                                setReason("");
                              }}
                              className="rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-[11px] font-bold text-rose-300"
                            >
                              Reddet
                            </button>
                          </>
                        )}
                        {r.status === "APPROVED" && (
                          <button
                            onClick={() => setDetail(r)}
                            className="flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300"
                          >
                            <FileText size={12} /> Dekont
                          </button>
                        )}
                        <button
                          onClick={() => setDetail(r)}
                          className="rounded-lg border border-[#243354] bg-[#10192c] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300"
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

      <Modal open={!!assignRow} onClose={() => setAssignRow(null)} title="Gruba Aktar">
        {assignRow && (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              {assignRow.playerName} — {formatTRY(assignRow.amount)} çekimini hangi
              gruba göndermek istiyorsunuz?
            </p>
            <Field label="Hedef alt grup">
              <select
                value={assignGroup}
                onChange={(e) => setAssignGroup(parseInt(e.target.value, 10))}
                className={inputCls}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </Field>
            <button
              disabled={busy}
              onClick={() =>
                patch(assignRow.id, { action: "assign", groupId: assignGroup })
              }
              className="w-full rounded-xl bg-violet-500 py-2.5 text-sm font-bold text-white"
            >
              Gruba Aktar
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!dekontRow} onClose={() => setDekontRow(null)} title="Dekont Ekle">
        {dekontRow && (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              Finans ekibi çekimi dekont eklemeden onaylayamaz. Dekont yüklendikten
              sonra onay butonu açılır.
            </p>
            <Field label="Dekont referans no">
              <input
                value={dekontRef}
                onChange={(e) => setDekontRef(e.target.value)}
                placeholder="DK-77821"
                className={inputCls}
              />
            </Field>
            <Field label="Dosya adı">
              <input
                type="file"
                onChange={(e) =>
                  setDekontFile(e.target.files?.[0]?.name ?? "")
                }
                className="block w-full text-sm text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-[#14d99a] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#06281c]"
              />
              {dekontFile && (
                <p className="mt-1 text-xs text-[#14d99a]">{dekontFile}</p>
              )}
            </Field>
            <button
              disabled={busy || (!dekontRef && !dekontFile)}
              onClick={() =>
                patch(dekontRow.id, {
                  action: "attach_dekont",
                  dekontRef,
                  dekontFileName: dekontFile,
                })
              }
              className="w-full rounded-xl bg-[#14d99a] py-2.5 text-sm font-bold text-[#06281c] disabled:opacity-40"
            >
              Dekontu Kaydet
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!rejectRow} onClose={() => setRejectRow(null)} title="Çekimi Reddet">
        {rejectRow && (
          <div className="space-y-4">
            <Field label="Red gerekçesi">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                className={inputCls}
                placeholder="Örn: IBAN adı üye ile eşleşmiyor..."
              />
            </Field>
            <button
              disabled={busy || !reason.trim()}
              onClick={() => patch(rejectRow.id, { action: "reject", reason })}
              className="w-full rounded-xl bg-rose-500 py-2.5 text-sm font-bold text-white disabled:opacity-40"
            >
              Reddet
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!detail} onClose={() => setDetail(null)} title="Çekim Detayı" wide>
        {detail && (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Info k="İşlem ID" v={detail.orderId} />
            <Info k="Marka" v={detail.brandName} />
            <Info k="Üye" v={detail.playerName} />
            <Info k="Tutar" v={formatTRY(detail.amount)} />
            <Info k="IBAN" v={detail.customerIban} />
            <Info k="Banka" v={detail.customerBank} />
            <Info k="Atanan grup" v={detail.groupName ?? "Admin havuzu"} />
            <Info k="Durum" v={detail.status} />
            <Info
              k="Bekleme"
              v={`${waitMinutes(detail.createdAt, detail.processedAt)} dk`}
            />
            {detail.rejectReason && <Info k="Red gerekçesi" v={detail.rejectReason} />}
            {detail.dekontAttached && (
              <>
                <Info k="Dekont ref" v={detail.dekontRef || "—"} />
                <Info k="Dekont dosya" v={detail.dekontFileName || "—"} />
                <Info k="Dekontu ekleyen" v={detail.dekontAddedBy ?? "—"} />
              </>
            )}
            {detail.processedBy && <Info k="İşleyen" v={detail.processedBy} />}
            {detail.processedAt && (
              <Info
                k="Onay / red süresi"
                v={`${waitMinutes(detail.createdAt, detail.processedAt)} dakika sonra ${detail.status === "APPROVED" ? "onaylandı" : "reddedildi"}`}
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  label,
  count,
  cls,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  cls: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
        active ? cls : "border-transparent text-slate-400 hover:text-slate-200"
      }`}
    >
      {active ? <Clock size={13} /> : <CheckCircle2 size={13} />}
      {label}
      <span className="rounded-full bg-black/30 px-1.5 py-0.5 text-[10px]">{count}</span>
    </button>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-lg border border-[#1a2740] bg-[#0b1220] px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-slate-500">{k}</p>
      <p className="mt-0.5 break-all font-medium text-slate-100">{v}</p>
    </div>
  );
}
