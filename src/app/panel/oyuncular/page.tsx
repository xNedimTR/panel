"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  RefreshCw,
  AlertTriangle,
  Ban,
  UserCheck,
  Globe,
  ShieldAlert,
} from "lucide-react";
import {
  Card,
  Spinner,
  EmptyState,
  Modal,
  StatusPill,
} from "@/components/ui";
import { formatTRY, formatDateTime } from "@/lib/format";
import { getSession } from "@/lib/session";
import type { GlobalPlayerProfile, SessionUser } from "@/lib/types";

export default function GlobalPlayersPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profiles, setProfiles] = useState<GlobalPlayerProfile[]>([]);
  const [stats, setStats] = useState({
    totalPlayers: 0,
    highRisk: 0,
    multiSite: 0,
    netProfit: 0,
  });
  const [loading, setLoading] = useState(true);
  const [riskFilter, setRiskFilter] = useState("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<GlobalPlayerProfile | null>(null);
  const [banReason, setBanReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const u = getSession();
    setUser(u);
    if (u && u.role !== "admin") {
      router.replace("/panel/yatirimlar");
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  function load() {
    fetch("/api/security/players")
      .then((r) => r.json())
      .then((d) => {
        setProfiles(d.profiles ?? []);
        setStats(d.stats ?? stats);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 4000);
  }

  async function addToBlacklist(p: GlobalPlayerProfile) {
    setBusy(true);
    try {
      const reason =
        banReason.trim() ||
        (p.riskReasons.length > 0
          ? p.riskReasons.join(" · ")
          : "Şüpheli oyuncu ve çapraz site aktivitesi");
      const res = await fetch("/api/security/blacklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "player",
          playerName: p.lastUsedName,
          ipAddress: p.ipAddress,
          usernames: p.usernames,
          ibans: p.ibans,
          reason,
          addedBy: user?.name ?? "kurucu",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash(
        `${p.lastUsedName} kara listeye eklendi (${data.count} kural). Güvenlik → Kara Liste sayfasından görebilirsiniz.`
      );
      setBanReason("");
      setSelected(null);
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Kara listeye eklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    const s = q.toLowerCase();
    return profiles.filter((p) => {
      const matchRisk = riskFilter === "all" || p.riskLevel === riskFilter;
      const matchQ =
        !s ||
        p.globalId.toLowerCase().includes(s) ||
        p.lastUsedName.toLowerCase().includes(s) ||
        p.ipAddress.toLowerCase().includes(s) ||
        p.usernames.some((u) => u.toLowerCase().includes(s));
      return matchRisk && matchQ;
    });
  }, [profiles, riskFilter, q]);

  if (loading) return <Spinner label="Oyuncu profilleri yükleniyor..." />;

  return (
    <div>
      {toast && (
        <div className="fade-in mb-4 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-3 text-sm text-[#14d99a]">
          {toast}
        </div>
      )}

      {/* Başlık */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 text-[#14d99a]">
            <UserCheck size={19} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-white">
                Global Oyuncu Kimliği &amp; IP/Veri Eşleme Masası
              </h1>
              <span className="rounded-md border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                Super Admin Özel
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Tüm sitelerdeki oyuncuların ad-soyad, IP adresi ve IBAN eşlemeleri; aynı IP veya aynı
              isimle açılan hesaplara göre otomatik risk skoru.
            </p>
          </div>
        </div>
        <button
          onClick={() => load()}
          className="flex items-center gap-1.5 rounded-xl bg-[#14d99a] px-4 py-2 text-xs font-bold text-[#06281c] hover:bg-[#2ee7ad]"
        >
          <RefreshCw size={13} /> Yenile
        </button>
      </div>

      {/* 4 KPI Kartı */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs text-slate-500">Toplam Oyuncu</p>
          <p className="mt-2 text-3xl font-bold text-white">{stats.totalPlayers}</p>
          <p className="mt-1 text-xs text-slate-500">Eşleştirilen tekil kimlik</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-slate-500">Yüksek Riskli Oyuncular</p>
          <p className="mt-2 text-3xl font-bold text-rose-400">{stats.highRisk}</p>
          <p className="mt-1 text-xs text-rose-400/80">Risk skoru ≥ 50 / Çoklu IP &amp; İsim</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-slate-500">Çoklu Site Kullananlar</p>
          <p className="mt-2 text-3xl font-bold text-sky-400">{stats.multiSite}</p>
          <p className="mt-1 text-xs text-slate-500">Birden fazla markada aktif</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-slate-500">Net Kasa Kârı / Zararı</p>
          <p
            className={`mt-2 text-3xl font-bold tabular-nums ${
              stats.netProfit >= 0 ? "text-[#14d99a]" : "text-rose-400"
            }`}
          >
            {formatTRY(stats.netProfit)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Yatırım - Çekim farkı</p>
        </Card>
      </div>

      {/* Merkezi Oyuncu Havuzu Tablosu */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1a2740] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              MERKEZİ OYUNCU HAVUZU
            </h2>
            <span className="rounded-md bg-[#14d99a]/15 px-2 py-0.5 text-[11px] font-bold text-[#14d99a]">
              {filtered.length} Oyuncu
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="rounded-xl border border-[#243354] bg-[#0b1220] px-3 py-2 text-xs text-slate-200 outline-none"
            >
              <option value="all">Tüm Risk Seviyeleri</option>
              <option value="high">Yüksek Risk (50+)</option>
              <option value="medium">Orta Risk (25-49)</option>
              <option value="low">Düşük Risk (0-24)</option>
            </select>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Oyuncu kodu, ad soyad veya IP ara..."
                className="w-64 rounded-xl border border-[#243354] bg-[#0b1220] py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-[#14d99a]/40"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1150px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Global ID</th>
                <th className="px-4 py-3">IP Adresi</th>
                <th className="px-4 py-3">Son Kullandığı İsim</th>
                <th className="px-4 py-3">Sitedeki Kullanıcı Adları</th>
                <th className="px-4 py-3">İşlem Yaptığı Siteler</th>
                <th className="px-4 py-3">Toplam Yatırım</th>
                <th className="px-4 py-3">Toplam Çekim</th>
                <th className="px-4 py-3">Durum / Risk</th>
                <th className="px-4 py-3 text-right">İstihbarat</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const riskCls =
                  p.riskLevel === "high"
                    ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                    : p.riskLevel === "medium"
                      ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                      : "bg-[#14d99a]/15 text-[#14d99a] border-[#14d99a]/30";
                const riskText =
                  p.riskLevel === "high"
                    ? `Yüksek (${p.riskScore})`
                    : p.riskLevel === "medium"
                      ? `Orta (${p.riskScore})`
                      : `Düşük (${p.riskScore})`;

                return (
                  <tr
                    key={p.globalId}
                    className="border-b border-[#1a2740]/70 hover:bg-white/[0.02]"
                  >
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-amber-400">
                      {p.globalId}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-sky-400">
                      {p.ipAddress}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{p.lastUsedName}</span>
                        {p.ipNames.length > 1 && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            <AlertTriangle size={10} /> Çoklu İsim ({p.ipNames.length})
                          </span>
                        )}
                        {p.sameNameAccounts.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                            <ShieldAlert size={10} /> Aynı İsim ({p.sameNameAccounts.length + 1})
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {p.usernames.map((u) => (
                          <span
                            key={u}
                            className="rounded-md border border-[#243354] bg-[#0b1220] px-2 py-0.5 font-mono text-[11px] text-amber-300"
                          >
                            @{u}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {p.sites.map((s) => (
                          <span
                            key={s}
                            className="rounded-md border border-indigo-500/30 bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-300"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums text-[#14d99a]">
                      {formatTRY(p.totalDeposit)}
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums text-sky-400">
                      {formatTRY(p.totalWithdrawal)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${riskCls}`}
                        >
                          {riskText}
                        </span>
                        {p.isBlacklisted && (
                          <span className="rounded-md bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                            KARA LİSTE
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        onClick={() => {
                          setSelected(p);
                          setBanReason("");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#14d99a]/30 bg-[#14d99a]/10 px-3 py-1.5 text-xs font-semibold text-[#14d99a] hover:bg-[#14d99a]/20"
                      >
                        <Search size={12} /> İncele
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <EmptyState text="Aramanıza uygun oyuncu profili bulunamadı." />
          )}
        </div>
      </Card>

      {/* İncele Modalı (2. Resim) */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={
          selected
            ? `${selected.lastUsedName} • ${selected.globalId}`
            : ""
        }
        wide
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">
                Global kimlik istihbarat özeti ve çapraz site hareketleri
              </p>
              <span
                className={`rounded-full border px-3 py-0.5 text-xs font-bold ${
                  selected.riskLevel === "high"
                    ? "border-rose-500/30 bg-rose-500/15 text-rose-300"
                    : selected.riskLevel === "medium"
                      ? "border-amber-500/30 bg-amber-500/15 text-amber-300"
                      : "border-[#14d99a]/30 bg-[#14d99a]/15 text-[#14d99a]"
                }`}
              >
                Risk: {selected.riskScore} (
                {selected.riskLevel === "high"
                  ? "Yüksek"
                  : selected.riskLevel === "medium"
                    ? "Orta"
                    : "Düşük"}
                )
              </span>
            </div>

            {selected.riskReasons.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                <span className="font-bold">Risk Tespiti:</span>{" "}
                {selected.riskReasons.join(" • ")}
              </div>
            )}

            {/* 4 Bilgi Kartı */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-3.5">
                <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Globe size={12} /> IP Adresi (Kimlik)
                </p>
                <p className="mt-2 break-all font-mono text-xs font-bold text-sky-400">
                  {selected.ipAddress}
                </p>
                <p className="mt-1 text-[10px] text-slate-500">Tekil Birincil Anahtar</p>
              </div>

              <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-3.5">
                <p className="text-[11px] text-slate-400">
                  Bu IP&apos;deki İsimler ({selected.ipNames.length})
                </p>
                <div className="mt-2 max-h-28 space-y-1.5 overflow-y-auto">
                  {selected.ipNames.map((nm, idx) => (
                    <div
                      key={nm}
                      className="flex items-center justify-between gap-1 rounded-lg bg-[#10192c] px-2 py-1 text-[11px]"
                    >
                      <span className="truncate font-medium text-slate-200">{nm}</span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                          idx === 0
                            ? "bg-indigo-500/20 text-indigo-300"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {idx === 0 ? "Son İsim" : "Ek İsim"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-3.5">
                <p className="text-[11px] text-slate-400">
                  Site Kullanıcı Adları ({selected.usernames.length})
                </p>
                <div className="mt-2 max-h-28 space-y-1.5 overflow-y-auto">
                  {selected.usernames.map((u) => (
                    <div
                      key={u}
                      className="flex items-center justify-between gap-1 rounded-lg bg-[#10192c] px-2 py-1 text-[11px]"
                    >
                      <span className="truncate font-mono text-amber-300">@{u}</span>
                      <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                        Site Hesabı
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-3.5">
                <p className="text-[11px] text-slate-400">
                  Kullanılan IBAN&apos;lar ({selected.ibans.length})
                </p>
                <div className="mt-2 max-h-28 space-y-1.5 overflow-y-auto">
                  {selected.ibans.length === 0 && (
                    <p className="text-[11px] text-slate-600">IBAN yok</p>
                  )}
                  {selected.ibans.map((ib) => (
                    <p
                      key={ib}
                      className="break-all rounded-lg bg-[#10192c] px-2 py-1 font-mono text-[10px] text-[#14d99a]"
                    >
                      {ib}
                    </p>
                  ))}
                </div>
              </div>
            </div>

            {selected.sameNameAccounts.length > 0 && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                <span className="font-bold">Aynı İsimle Açılmış Diğer Hesaplar: </span>
                {selected.sameNameAccounts.join(", ")}
              </div>
            )}

            {/* Tüm sitelerdeki kronolojik işlem geçmişi */}
            <div className="overflow-hidden rounded-xl border border-[#1a2740] bg-[#0b1220]">
              <div className="flex items-center justify-between border-b border-[#1a2740] px-4 py-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  TÜM SİTELERDEKİ KRONOLOJİK İŞLEM GEÇMİŞİ
                </h3>
                <span className="text-[11px] text-slate-500">
                  {selected.transactions.length} İşlem
                </span>
              </div>
              <div className="max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[#0b1220]">
                    <tr className="border-b border-[#1a2740] text-[10px] uppercase text-slate-500">
                      <th className="px-4 py-2">Tarih</th>
                      <th className="px-4 py-2">Site / Marka</th>
                      <th className="px-4 py-2">Tür</th>
                      <th className="px-4 py-2">Tutar</th>
                      <th className="px-4 py-2">Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.transactions.map((t) => (
                      <tr key={t.orderId} className="border-b border-[#1a2740]/50">
                        <td className="px-4 py-2.5 tabular-nums text-slate-400">
                          {formatDateTime(t.date)}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-white">
                          {t.brandName}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              t.type === "YATIRIM"
                                ? "bg-[#14d99a]/15 text-[#14d99a]"
                                : "bg-indigo-500/20 text-indigo-300"
                            }`}
                          >
                            {t.type}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-2.5 font-bold tabular-nums ${
                            t.type === "YATIRIM" ? "text-[#14d99a]" : "text-sky-400"
                          }`}
                        >
                          {formatTRY(t.amount)}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusPill status={t.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {selected.transactions.length === 0 && (
                  <p className="py-6 text-center text-xs text-slate-500">
                    İşlem geçmişi bulunmuyor.
                  </p>
                )}
              </div>
            </div>

            {/* Kara listeye ekleme sebebi & aksiyon */}
            <div className="space-y-3 border-t border-[#1a2740] pt-4">
              <input
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                placeholder="Kara liste gerekçesi (boş bırakılırsa otomatik risk gerekçesi yazılır)..."
                className="w-full rounded-xl border border-[#243354] bg-[#0b1220] px-3.5 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-rose-500/40"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-1.5 text-[11px] text-amber-400">
                  <AlertTriangle size={13} />
                  Kara listeye ekleme oyuncunun tüm IP ve IBAN&apos;larını sistemsel engeller.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setSelected(null)}
                    className="rounded-xl border border-[#243354] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                  >
                    Kapat
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => addToBlacklist(selected)}
                    className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-40"
                  >
                    <Ban size={13} /> Tek Tıkla Kara Listeye Ekle
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
