"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, RefreshCw } from "lucide-react";
import { Card, Spinner, PageHeader, EmptyState } from "@/components/ui";
import { getSession } from "@/lib/session";
import type { Group, BankAccount, StaffMember } from "@/lib/types";

export default function GroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const u = getSession();
    if (u && u.role !== "admin") {
      router.replace("/panel/yatirimlar");
      return;
    }
    load();
  }, [router]);

  function load() {
    Promise.all([
      fetch("/api/groups").then((r) => (r.ok ? r.json() : { groups: [], accounts: [] })),
      fetch("/api/staff").then((r) => (r.ok ? r.json() : { staff: [] })),
    ])
      .then(([g, s]) => {
        setGroups(g.groups ?? []);
        setAccounts(g.accounts ?? []);
        setStaff(s.staff ?? []);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }

  async function deleteGroup(g: Group) {
    setBusy(true);
    try {
      const res = await fetch(`/api/groups?id=${g.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Grup silinemedi.");
      setToast(`"${g.name}" grubu silindi (havuz ve dağıtım listesinden kaldırıldı).`);
      setTimeout(() => setToast(""), 3500);
      load();
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Hata oluştu.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <div>
      {toast && (
        <div className="fade-in mb-4 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-3 text-sm text-[#14d99a]">
          {toast}
        </div>
      )}

      <PageHeader
        title="Gruplar & Çalışanlar"
        description="Havale grupları, bağlı operasyon çalışanları, IBAN hesapları ve giriş durumları."
      >
        <button
          onClick={() => load()}
          className="flex items-center gap-1.5 rounded-xl border border-[#243354] bg-[#10192c] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
        >
          <RefreshCw size={13} /> Yenile
        </button>
      </PageHeader>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => {
          const accs = accounts.filter((a) => a.groupId === g.id);
          const members = staff.filter((s) => s.groupId === g.id);
          const isActive = g.status === "active";
          return (
            <Card key={g.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">{g.name}</h3>
                  <p className="text-xs text-slate-500">kod: {g.code}</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex flex-col items-end gap-1">
                    <span className="rounded-md bg-[#14d99a]/15 px-2 py-0.5 text-[11px] font-bold text-[#14d99a]">
                      %{g.commissionRate} komisyon
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? "bg-[#14d99a]/15 text-[#14d99a]"
                          : "bg-slate-500/15 text-slate-400"
                      }`}
                    >
                      {isActive ? "● AKTİF" : "○ PASİF"}
                    </span>
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => deleteGroup(g)}
                    title="Grubu Sil"
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-[#0b1220] px-2 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">Ağırlık</p>
                  <p className="text-sm font-bold text-slate-100">%{g.weight}</p>
                </div>
                <div className="rounded-lg bg-[#0b1220] px-2 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">Günlük Limit</p>
                  <p className="text-sm font-bold text-slate-100">
                    {new Intl.NumberFormat("tr-TR").format(g.dailyLimit)} ₺
                  </p>
                </div>
                <div className="rounded-lg bg-[#0b1220] px-2 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">Kota</p>
                  <p className="text-sm font-bold text-slate-100">
                    {new Intl.NumberFormat("tr-TR").format(g.depositQuota)} ₺
                  </p>
                </div>
              </div>

              <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Operasyon Çalışanları
              </p>
              <div className="mt-2 space-y-1.5">
                {members.length === 0 && (
                  <p className="text-xs text-slate-600">Bu gruba bağlı çalışan yok.</p>
                )}
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-lg border border-[#1a2740] bg-[#0b1220] px-3 py-2"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-200">
                        {m.name}{" "}
                        <span className="font-normal text-slate-500">@{m.username}</span>
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Son giriş: {m.lastLoginIp || "—"}
                      </p>
                    </div>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        m.status === "active"
                          ? "bg-[#14d99a]/15 text-[#14d99a]"
                          : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {m.status === "active" ? "AKTİF" : "PASİF"}
                    </span>
                  </div>
                ))}
              </div>

              <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                IBAN Hesapları
              </p>
              <div className="mt-2 space-y-2">
                {accs.length === 0 && (
                  <p className="text-xs text-slate-600">Kayıtlı IBAN yok.</p>
                )}
                {accs.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-[#1a2740] bg-[#0b1220] px-3 py-2"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-200">{a.bankName}</p>
                      <span
                        className={`text-[10px] font-bold ${
                          a.status === "active" ? "text-[#14d99a]" : "text-rose-400"
                        }`}
                      >
                        {a.status === "active" ? "AKTİF" : "KAPATILDI"}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-amber-300/90">{a.iban}</p>
                    <p className="text-[11px] text-slate-500">
                      {a.holderName} · Ekleyen: {a.addedBy || "—"}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
      {groups.length === 0 && <EmptyState text="Kayıtlı grup bulunmuyor." />}
    </div>
  );
}
