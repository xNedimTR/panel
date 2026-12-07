"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {
  FileSpreadsheet,
  Plug,
  BookOpen,
  Download,
} from "lucide-react";
import {
  Card,
  Spinner,
  EmptyState,
  StatusPill,
} from "@/components/ui";
import { formatTRY, formatDateTime } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { Brand, Group, SessionUser } from "@/lib/types";

interface ReportRow {
  uid: string;
  orderId: string;
  brandId: number;
  brandName: string;
  groupId: number | null;
  groupName: string;
  playerName: string;
  playerUsername: string;
  customerIp: string;
  type: "Yatırım" | "Çekim";
  amount: number;
  commission: number;
  status: string;
  createdAt: string;
}

interface SiteSummary {
  brandId: number;
  brandName: string;
  approvedDeposits: number;
  approvedDepositsCount: number;
  approvedWithdrawals: number;
  approvedWithdrawalsCount: number;
  commission: number;
  net: number;
  rejectedCount: number;
  pendingCount: number;
}

export default function ReportsPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [siteSummary, setSiteSummary] = useState<SiteSummary[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);

  const [siteFilter, setSiteFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [groupFilter, setGroupFilter] = useState("all");

  useEffect(() => {
    setUser(getSession());
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteFilter, startDate, endDate, typeFilter, statusFilter, groupFilter]);

  function load() {
    const qs = new URLSearchParams();
    if (siteFilter !== "all") qs.set("brandId", siteFilter);
    if (startDate) qs.set("startDate", startDate);
    if (endDate) qs.set("endDate", endDate);
    if (typeFilter !== "all") qs.set("type", typeFilter);
    if (statusFilter !== "all") qs.set("status", statusFilter);
    if (groupFilter !== "all") qs.set("groupId", groupFilter);

    fetch(`/api/finance/reports?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setRows(d.rows ?? []);
        setSiteSummary(d.siteSummary ?? []);
        setBrands(d.brands ?? []);
        setGroups(d.groups ?? []);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }

  function exportReconciliationExcel() {
    const summaryData = siteSummary.map((s) => ({
      "Site / Marka": s.brandName,
      "Onaylı Yatırım (₺)": s.approvedDeposits,
      "Yatırım Adet": s.approvedDepositsCount,
      "Onaylı Çekim (₺)": s.approvedWithdrawals,
      "Çekim Adet": s.approvedWithdrawalsCount,
      "Komisyon (₺)": s.commission,
      "Net Tutar (₺)": s.net,
      "Reddedilen": s.rejectedCount,
      "Bekleyen": s.pendingCount,
    }));

    const detailData = rows.map((r) => ({
      Tarih: formatDateTime(r.createdAt),
      "Sipariş ID": r.orderId,
      Marka: r.brandName,
      Müşteri: r.playerName,
      "Kullanıcı Adı": r.playerUsername,
      Tür: r.type,
      "Tutar (₺)": r.amount,
      "Komisyon (₺)": r.commission,
      Durum: r.status,
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryData), "Site Mutabakati");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detailData), "Islemler");
    const stamp = startDate || new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `mutabakat-${stamp}.xlsx`);
  }

  function exportFilteredExcel() {
    const data = rows.map((r) => ({
      Tarih: formatDateTime(r.createdAt),
      "Sipariş ID": r.orderId,
      Marka: r.brandName,
      Müşteri: r.playerName,
      "Kullanıcı Adı": `@${r.playerUsername}`,
      IP: r.customerIp,
      Tür: r.type,
      "Tutar (₺)": r.amount,
      "Komisyon (₺)": r.commission,
      "Alt Grup": r.groupName,
      Durum: r.status,
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "Rapor");
    const stamp = startDate || new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `finans-raporu-${stamp}.xlsx`);
  }

  if (loading) return <Spinner label="Raporlar yükleniyor..." />;

  const isAdmin = user?.role === "admin";

  return (
    <div>
      {/* Üst Site API Entegrasyon Barı (5. Resim) */}
      {isAdmin && (
        <Card className="mb-4 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400">
              <Plug size={17} />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Site API entegrasyonu</p>
              <p className="text-xs text-slate-500">
                Anahtarlar, webhook adresleri ve log takibi Entegrasyon menüsünde.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link
              href="/panel/entegrasyon"
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-500"
            >
              Siteler &amp; API
            </Link>
            <Link
              href="/panel/entegrasyon?guide=1"
              className="flex items-center gap-1.5 rounded-xl border border-[#243354] bg-[#10192c] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <BookOpen size={13} /> Site Ekleme Öğreticisi
            </Link>
          </div>
        </Card>
      )}

      {/* Site Mutabakatı Kartı */}
      <Card className="mb-4 p-5">
        <h2 className="text-sm font-bold text-white">Site Mutabakatı</h2>
        <p className="mt-1 text-xs text-slate-500">
          Seçilen site ve tarih aralığı için yatırım/çekim mutabakatını Excel olarak indirin.
          Dosya siteye gönderilebilir; alt grup bilgisi içermez.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Site</label>
            <select
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              className="w-full rounded-xl border border-[#243354] bg-[#0b1220] px-3 py-2 text-xs text-slate-200 outline-none"
            >
              <option value="all">Tüm siteler</option>
              {brands.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Başlangıç</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-[#243354] bg-[#0b1220] px-3 py-2 text-xs text-slate-200 outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Bitiş</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-[#243354] bg-[#0b1220] px-3 py-2 text-xs text-slate-200 outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={exportReconciliationExcel}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#14d99a] py-2 text-xs font-bold text-[#06281c] hover:bg-[#2ee7ad]"
            >
              <FileSpreadsheet size={14} /> Mutabakat Excel&apos;i İndir
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] text-slate-500">
                <th className="py-2 pr-4">Site</th>
                <th className="py-2 pr-4">Onaylı Yatırım</th>
                <th className="py-2 pr-4">Onaylı Çekim</th>
                <th className="py-2 pr-4">Komisyon</th>
                <th className="py-2 pr-4">Net</th>
                <th className="py-2 text-right">Reddedilen / Bekleyen</th>
              </tr>
            </thead>
            <tbody>
              {siteSummary.map((s) => (
                <tr key={s.brandId} className="border-b border-[#1a2740]/50">
                  <td className="py-2.5 pr-4 font-semibold text-white">{s.brandName}</td>
                  <td className="py-2.5 pr-4 font-bold tabular-nums text-[#14d99a]">
                    {formatTRY(s.approvedDeposits)}{" "}
                    <span className="font-normal text-slate-500">({s.approvedDepositsCount})</span>
                  </td>
                  <td className="py-2.5 pr-4 font-bold tabular-nums text-sky-400">
                    {formatTRY(s.approvedWithdrawals)}{" "}
                    <span className="font-normal text-slate-500">({s.approvedWithdrawalsCount})</span>
                  </td>
                  <td className="py-2.5 pr-4 font-bold tabular-nums text-amber-400">
                    {formatTRY(s.commission)}
                  </td>
                  <td className="py-2.5 pr-4 font-bold tabular-nums text-white">
                    {formatTRY(s.net)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-slate-400">
                    {s.rejectedCount} / {s.pendingCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Filtrelenebilir Raporlama & Analiz */}
      <Card className="mb-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">Filtrelenebilir Raporlama &amp; Analiz</h2>
            <p className="mt-1 text-xs text-slate-500">
              Tüm yatırım ve çekim kayıtlarını filtreleyin; indirilen Excel aynı filtreyi uygular.
            </p>
          </div>
          <button
            onClick={exportFilteredExcel}
            className="flex items-center gap-1.5 rounded-xl bg-[#14d99a] px-4 py-2 text-xs font-bold text-[#06281c] hover:bg-[#2ee7ad]"
          >
            <Download size={14} /> Excel Olarak İndir
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">İşlem Türü</label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-xl border border-[#243354] bg-[#0b1220] px-3 py-2 text-xs text-slate-200 outline-none"
            >
              <option value="all">Tümü</option>
              <option value="Yatırım">Yatırım</option>
              <option value="Çekim">Çekim</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Durum</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-[#243354] bg-[#0b1220] px-3 py-2 text-xs text-slate-200 outline-none"
            >
              <option value="all">Tümü</option>
              <option value="APPROVED">APPROVED (Onaylandı)</option>
              <option value="PAYMENT_NOTIFIED">PAYMENT_NOTIFIED (Bekliyor)</option>
              <option value="REJECTED">REJECTED (Reddedildi)</option>
              <option value="PENDING_ADMIN_DISPATCH">PENDING_ADMIN_DISPATCH (Havuz)</option>
              <option value="ASSIGNED_TO_GROUP">ASSIGNED_TO_GROUP (Grupta)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Site</label>
            <select
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              className="w-full rounded-xl border border-[#243354] bg-[#0b1220] px-3 py-2 text-xs text-slate-200 outline-none"
            >
              <option value="all">Tüm siteler</option>
              {brands.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-400">Alt Grup</label>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-full rounded-xl border border-[#243354] bg-[#0b1220] px-3 py-2 text-xs text-slate-200 outline-none"
            >
              <option value="all">Tüm gruplar</option>
              {groups.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Detaylı İşlem Tablosu */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Tarih</th>
                <th className="px-4 py-3">Sipariş ID</th>
                <th className="px-4 py-3">Marka</th>
                <th className="px-4 py-3">Müşteri</th>
                <th className="px-4 py-3">Tür</th>
                <th className="px-4 py-3">Tutar</th>
                <th className="px-4 py-3">Komisyon</th>
                <th className="px-4 py-3">Grup</th>
                <th className="px-4 py-3">Durum</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.uid} className="border-b border-[#1a2740]/70 hover:bg-white/[0.02]">
                  <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-slate-400">
                    {formatDateTime(r.createdAt)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-200">{r.orderId}</td>
                  <td className="px-4 py-3 text-xs text-slate-300">{r.brandName}</td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-semibold text-white">{r.playerName}</p>
                    <p className="text-[10px] text-slate-500">
                      @{r.playerUsername} · IP {r.customerIp}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs font-bold ${
                        r.type === "Yatırım" ? "text-[#14d99a]" : "text-sky-400"
                      }`}
                    >
                      {r.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold tabular-nums text-white">
                    {formatTRY(r.amount)}
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-amber-400">
                    {formatTRY(r.commission)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">{r.groupName}</td>
                  <td className="px-4 py-3">
                    <StatusPill status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <EmptyState text="Seçilen filtrede işlem bulunamadı." />}
        </div>
      </Card>
    </div>
  );
}
