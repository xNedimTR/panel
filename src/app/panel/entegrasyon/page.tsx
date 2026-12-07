"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plug,
  BookOpen,
  RefreshCw,
  Plus,
  Eye,
  Send,
  Pause,
  Play,
  KeyRound,
  Copy,
  Check,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  Card,
  Spinner,
  EmptyState,
  Modal,
  Field,
  inputCls,
} from "@/components/ui";
import { getSession } from "@/lib/session";
import type { Brand } from "@/lib/types";

interface BrandRow extends Brand {
  recentLogs?: {
    id: number;
    endpoint: string;
    status: string;
    httpCode: number;
    message: string;
    createdAt: string;
  }[];
}

function IntegrationInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [origin, setOrigin] = useState("https://primevpay.panel");
  const [copied, setCopied] = useState("");

  const [detailRow, setDetailRow] = useState<BrandRow | null>(null);
  const [webhookDraft, setWebhookDraft] = useState("");
  const [siteOpen, setSiteOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const [siteForm, setSiteForm] = useState({
    name: "",
    depositCommission: "3.5",
    withdrawCommission: "1.0",
    webhookUrl: "",
    username: "",
    password: "",
  });

  // Simülasyon
  const [simBrandKey, setSimBrandKey] = useState("");
  const [simName, setSimName] = useState("Emirhan Şahin");
  const [simUsername, setSimUsername] = useState("emirhan34");
  const [simAmount, setSimAmount] = useState("3500");
  const [simIban, setSimIban] = useState("TR440006200011223344556677");

  useEffect(() => {
    const u = getSession();
    if (u && u.role !== "admin") {
      router.replace("/panel/yatirimlar");
      return;
    }
    if (typeof window !== "undefined") setOrigin(window.location.origin);
    if (searchParams.get("guide") === "1") setGuideOpen(true);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, searchParams]);

  function load() {
    fetch("/api/brands")
      .then((r) => r.json())
      .then((d) => {
        setBrands(d.brands ?? []);
        if (!simBrandKey && d.brands?.length) setSimBrandKey(d.brands[0].apiKey);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 4500);
  }

  function copyText(text: string, label: string) {
    navigator.clipboard?.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(""), 2000);
  }

  async function brandAction(id: number, body: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/brands/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash(data.message ?? "Site entegrasyonu güncellendi.");
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "İşlem başarısız.");
    } finally {
      setBusy(false);
    }
  }

  async function createSite() {
    setBusy(true);
    try {
      const res = await fetch("/api/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(siteForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSiteOpen(false);
      setSiteForm({
        name: "",
        depositCommission: "3.5",
        withdrawCommission: "1.0",
        webhookUrl: "",
        username: "",
        password: "",
      });
      flash(`Yeni site eklendi. API Key: ${data.apiKey}`);
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Eklenemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function simulateTraffic(kind: "deposit" | "withdrawal") {
    setBusy(true);
    try {
      const endpoint =
        kind === "deposit" ? "/api/v1/deposits/create" : "/api/v1/withdrawals/create";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-prime-key": simBrandKey,
        },
        body: JSON.stringify({
          internalTest: true,
          username: simUsername,
          fullName: simName,
          amount: parseInt(simAmount, 10),
          iban: simIban,
          bankName: "Garanti BBVA",
          senderBank: "Garanti BBVA",
          customerIp: "185.44.12.90",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      flash(
        kind === "deposit"
          ? `Test yatırım (${data.orderId}) Yatırım Masası'na düştü!`
          : `Test çekim (${data.orderId}) Çekim Masası Admin Havuzu'na düştü!`
      );
      load();
    } catch (e) {
      flash(e instanceof Error ? e.message : "Test gönderilemedi.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Siteler & API yükleniyor..." />;

  const nodeSnippet = `const crypto = require("crypto");

const body = JSON.stringify({
  username: "ahmet34",
  fullName: "Ahmet Yılmaz",
  amount: 2500,
  senderBank: "Garanti BBVA",
  customerIp: "185.44.12.90"
});

const timestamp = Date.now().toString();
const signature = crypto
  .createHmac("sha256", "${brands[0]?.apiSecret || "SECRET_KEY"}")
  .update(timestamp + "." + body)
  .digest("hex");

await fetch("${origin}/api/v1/deposits/create", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-prime-key": "${brands[0]?.apiKey || "API_KEY"}",
    "x-prime-timestamp": timestamp,
    "x-prime-signature": signature
  },
  body
});`;

  return (
    <div>
      {toast && (
        <div className="fade-in mb-4 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-3 text-sm text-[#14d99a]">
          {toast}
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-white">
            <Plug size={19} className="text-[#14d99a]" />
            Siteler &amp; API Entegrasyonu
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Her site için ayrı API anahtarı, webhook adresi ve teslim durumu. Siteleri tek tek
            ekleyin; anahtar ve öğreticiyi site ekibine iletin.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setGuideOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-[#14d99a]/40 bg-[#14d99a]/10 px-4 py-2 text-xs font-bold text-[#14d99a] hover:bg-[#14d99a]/20"
          >
            <BookOpen size={14} /> Site Ekleme Öğreticisi
          </button>
          <button
            onClick={() => load()}
            className="flex items-center gap-1.5 rounded-xl border border-[#243354] bg-[#10192c] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            <RefreshCw size={13} /> Yenile
          </button>
          <button
            onClick={() => setSiteOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
          >
            <Plus size={14} /> Site Ekle
          </button>
        </div>
      </div>

      {/* 3 Bilgi Kartı (6. Resim) */}
      <div className="mb-5 grid gap-4 lg:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-slate-500">API temel adresi</p>
          <p className="mt-1.5 break-all font-mono text-sm font-semibold text-white">
            {origin}/api/v1
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Kimlik doğrulama (Panele Özel)</p>
          <p className="mt-1.5 font-mono text-xs font-semibold text-[#14d99a]">
            x-prime-key + x-prime-timestamp + x-prime-signature (HMAC-SHA256)
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Uçlar</p>
          <p className="mt-1.5 font-mono text-xs font-semibold text-slate-200">
            /deposits/create · /withdrawals/create · /transactions/status
          </p>
        </Card>
      </div>

      {/* Siteler Tablosu */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1a2740] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Site</th>
                <th className="px-5 py-3">Webhook</th>
                <th className="px-5 py-3">İşlem</th>
                <th className="px-5 py-3">Log</th>
                <th className="px-5 py-3 text-right">Eylemler</th>
              </tr>
            </thead>
            <tbody>
              {brands.map((b) => (
                <tr key={b.id} className="border-b border-[#1a2740]/70 hover:bg-white/[0.02]">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-white">{b.name}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          b.isActive
                            ? "bg-[#14d99a]/15 text-[#14d99a]"
                            : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {b.isActive ? "CANLI" : "DURDURULDU"}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="rounded-md border border-[#243354] bg-[#0b1220] px-2.5 py-1 text-xs text-slate-300">
                      {b.webhookUrl ? b.webhookUrl : "tanımsız"}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-semibold tabular-nums text-white">
                    {b.txCount ?? 0}
                  </td>
                  <td className="px-5 py-4 text-xs">
                    {(b.errorCount ?? 0) > 0 ? (
                      <span className="font-semibold text-amber-400">
                        {b.errorCount} uyarı/hata
                      </span>
                    ) : (
                      <span className="text-slate-400">{b.logCount ?? 0} kayıt</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button
                        onClick={() => {
                          setDetailRow(b);
                          setWebhookDraft(b.webhookUrl || "");
                        }}
                        className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
                      >
                        <Eye size={12} /> Detay
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => brandAction(b.id, { action: "test_webhook" })}
                        className="flex items-center gap-1 rounded-lg border border-[#243354] bg-[#10192c] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-white"
                      >
                        <Send size={12} /> Test Gönder
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => brandAction(b.id, { action: "toggle" })}
                        className="flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300"
                      >
                        {b.isActive ? <Pause size={12} /> : <Play size={12} />}
                        {b.isActive ? "Durdur" : "Aktif Et"}
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => brandAction(b.id, { action: "regenerate_keys" })}
                        className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-300"
                      >
                        <KeyRound size={12} /> Anahtarları Yenile
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {brands.length === 0 && <EmptyState text="Henüz entegre site yok." />}
        </div>
      </Card>

      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        API anahtarı, secret, webhook adresi ve bilgi paketi sitenin <span className="font-bold text-slate-300">Detay</span>{" "}
        penceresindedir. Anahtar yenilendiğinde yeni secret ile imzalanan istekler kabul edilir;
        tüm adımlar için sağ üstteki <span className="font-bold text-[#14d99a]">Site Ekleme Öğreticisi</span>&apos;ne
        tıklayın.
      </p>

      {/* Detay Modalı */}
      <Modal
        open={!!detailRow}
        onClose={() => setDetailRow(null)}
        title={detailRow ? `${detailRow.name} — API Anahtarları & Webhook` : ""}
        wide
      >
        {detailRow && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">API Key (x-prime-key)</span>
                <button
                  onClick={() => copyText(detailRow.apiKey, "key")}
                  className="flex items-center gap-1 text-xs text-[#14d99a]"
                >
                  {copied === "key" ? <Check size={12} /> : <Copy size={12} />} Kopyala
                </button>
              </div>
              <p className="mt-1 font-mono text-xs font-bold text-white">{detailRow.apiKey}</p>
            </div>

            <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">API Secret (HMAC-SHA256)</span>
                <button
                  onClick={() => copyText(detailRow.apiSecret, "sec")}
                  className="flex items-center gap-1 text-xs text-[#14d99a]"
                >
                  {copied === "sec" ? <Check size={12} /> : <Copy size={12} />} Kopyala
                </button>
              </div>
              <p className="mt-1 break-all font-mono text-xs font-bold text-amber-300">
                {detailRow.apiSecret}
              </p>
            </div>

            <Field label="Webhook Bildirim URL">
              <div className="flex gap-2">
                <input
                  value={webhookDraft}
                  onChange={(e) => setWebhookDraft(e.target.value)}
                  placeholder="https://api.siteniz.com/primevpay/webhook"
                  className={inputCls}
                />
                <button
                  disabled={busy}
                  onClick={() =>
                    brandAction(detailRow.id, {
                      action: "update_webhook",
                      webhookUrl: webhookDraft,
                    })
                  }
                  className="rounded-xl bg-[#14d99a] px-4 text-xs font-bold text-[#06281c]"
                >
                  Kaydet
                </button>
              </div>
            </Field>

            {detailRow.recentLogs && detailRow.recentLogs.length > 0 && (
              <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-3">
                <p className="mb-2 text-[11px] font-bold uppercase text-slate-400">Son Loglar</p>
                <div className="space-y-1.5 text-xs">
                  {detailRow.recentLogs.map((l) => (
                    <div key={l.id} className="flex justify-between gap-2">
                      <span className={l.status === "error" ? "text-rose-300" : "text-[#14d99a]"}>
                        [{l.httpCode}] {l.message}
                      </span>
                      <span className="text-slate-500">{l.endpoint}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Yeni Site Ekle Modalı */}
      <Modal open={siteOpen} onClose={() => setSiteOpen(false)} title="Yeni Site / Marka Entegrasyonu" wide>
        <div className="space-y-4">
          <Field label="Marka / Site Adı *">
            <input
              value={siteForm.name}
              onChange={(e) => setSiteForm({ ...siteForm, name: e.target.value })}
              className={inputCls}
              placeholder="Örn: RoyalCasino VIP"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Yatırım Komisyonu (%) *">
              <input
                value={siteForm.depositCommission}
                onChange={(e) => setSiteForm({ ...siteForm, depositCommission: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Çekim Komisyonu (%) *">
              <input
                value={siteForm.withdrawCommission}
                onChange={(e) => setSiteForm({ ...siteForm, withdrawCommission: e.target.value })}
                className={inputCls}
              />
            </Field>
          </div>
          <Field label="Webhook Bildirim URL'i">
            <input
              value={siteForm.webhookUrl}
              onChange={(e) => setSiteForm({ ...siteForm, webhookUrl: e.target.value })}
              className={inputCls}
              placeholder="https://api.siteniz.com/primevpay/webhook"
            />
          </Field>
          <div className="rounded-xl border border-[#243354] bg-[#0b1220] p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-400">
              İlk Site Yöneticisi Bilgileri (BRAND_USER)
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Kullanıcı Adı *">
                <input
                  value={siteForm.username}
                  onChange={(e) => setSiteForm({ ...siteForm, username: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Giriş Şifresi (min 6 karakter) *">
                <input
                  value={siteForm.password}
                  onChange={(e) => setSiteForm({ ...siteForm, password: e.target.value })}
                  className={inputCls}
                />
              </Field>
            </div>
          </div>
          <button
            disabled={busy || !siteForm.name || !siteForm.username || siteForm.password.length < 6}
            onClick={createSite}
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white disabled:opacity-40"
          >
            Kaydet &amp; API Anahtarlarını Üret
          </button>
        </div>
      </Modal>

      {/* Site Ekleme Öğreticisi Modalı */}
      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Site Ekleme Öğreticisi — Adım Adım Entegrasyon Rehberi"
        wide
      >
        <div className="space-y-5 text-sm">
          <div className="rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 p-4 text-xs leading-relaxed text-slate-200">
            Bu rehber; yeni bir bahis sitesini panele nasıl bağlayacağınızı, üyeler yatırım
            yaptığında <strong>Yatırım Masası</strong>&apos;na nasıl düştüğünü ve çekim talebi
            verildiğinde <strong>Çekim Havuzu</strong>&apos;na nasıl eklendiğini adım adım anlatır.
          </div>

          {/* Adım 1 */}
          <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Plus size={15} className="text-indigo-400" />
              1. Adım: Yeni Siteyi Panele Ekleme
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Sağ üstteki <strong>+ Site Ekle</strong> butonuna tıklayın. Site adı, yatırım/çekim
              komisyon oranları, sitenizin webhook adresi ve site yöneticisi bilgilerini girin.
              Sistem bu site için benzersiz bir{" "}
              <code className="text-[#14d99a]">x-prime-key</code> (API Key) ve{" "}
              <code className="text-amber-300">API Secret</code> üretir.
            </p>
          </div>

          {/* Adım 2 */}
          <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldCheck size={15} className="text-[#14d99a]" />
              2. Adım: Panele Özel Kimlik Doğrulama (HMAC-SHA256)
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Sitenizden panelimize gelen her istek sahte talepleri önlemek için{" "}
              <strong>HMAC-SHA256</strong> ile imzalanır. İstek başlıklarına (Headers) şu 3
              değer eklenir:
            </p>
            <ul className="mt-2 space-y-1 text-xs text-slate-300">
              <li>• <code className="text-[#14d99a]">x-prime-key</code>: Sitenizin API Key&apos;i</li>
              <li>• <code className="text-[#14d99a]">x-prime-timestamp</code>: Milisaniye cinsinden zaman damgası</li>
              <li>• <code className="text-[#14d99a]">x-prime-signature</code>: <code>HMAC_SHA256(apiSecret, timestamp + &quot;.&quot; + JSON_BODY)</code></li>
            </ul>
            <pre className="mt-3 overflow-x-auto rounded-lg border border-[#1a2740] bg-[#070b16] p-3 text-[11px] text-slate-300">
              {nodeSnippet}
            </pre>
          </div>

          {/* Adım 3 */}
          <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <ArrowDownLeft size={15} className="text-[#14d99a]" />
              3. Adım: Sitede Yatırım Olunca Yatırım Masasına Nasıl Düşer?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Oyuncu sitenizde ödeme formunu onayladığında siteniz{" "}
              <code className="text-[#14d99a]">POST {origin}/api/v1/deposits/create</code>{" "}
              adresine oyuncunun adı, kullanıcı adı, tutar, IP adresi ve gönderen bankayı gönderir.
              Panel otomatik olarak:
            </p>
            <ul className="mt-2 space-y-1 text-xs text-slate-300">
              <li>1) Kara liste (IP / isim / kullanıcı adı) kontrolü yapar.</li>
              <li>2) Marka Kilidi varsa kilitli gruba, yoksa Dağıtım Ağırlığı (%) oranına göre aktif gruba + aktif IBAN&apos;a atar.</li>
              <li>3) Kaydı <strong>İşlemler → Yatırım Masası</strong> ekranına anında düşürür ve sitenize yatırılacak IBAN bilgisini döner.</li>
            </ul>
          </div>

          {/* Adım 4 */}
          <div className="rounded-xl border border-[#1a2740] bg-[#0b1220] p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <ArrowUpRight size={15} className="text-violet-400" />
              4. Adım: Siteden Çekim Verildiğinde Havuza Nasıl Eklenir?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Oyuncu sitenizden çekim talebi verdiğinde siteniz{" "}
              <code className="text-violet-300">POST {origin}/api/v1/withdrawals/create</code>{" "}
              adresine üyenin IBAN, banka, ad-soyad ve tutar bilgisini gönderir. Talep doğrudan{" "}
              <strong>İşlemler → Çekim Masası → 1. Dağıtım Bekleyenler (Admin Havuzu)</strong>{" "}
              bölümüne düşer. Kurucu <strong>Gruba Aktar</strong> ile ekibe yollar, finans ekibi
              dekont yükleyip onaylar ve sitenize webhook ile bildirilir.
            </p>
          </div>

          {/* Canlı Test Simülatörü */}
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Zap size={15} className="text-amber-400" />
              Canlı Test: Siteden Panele Örnek Yatırım veya Çekim Gönder
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Kaynak Site">
                <select
                  value={simBrandKey}
                  onChange={(e) => setSimBrandKey(e.target.value)}
                  className={inputCls}
                >
                  {brands.map((b) => (
                    <option key={b.id} value={b.apiKey}>
                      {b.name} ({b.apiKey})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Tutar (₺)">
                <input
                  value={simAmount}
                  onChange={(e) => setSimAmount(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label="Üye Ad Soyad">
                <input
                  value={simName}
                  onChange={(e) => setSimName(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label="Üye Kullanıcı Adı">
                <input
                  value={simUsername}
                  onChange={(e) => setSimUsername(e.target.value)}
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="mt-3">
              <Field label="Üye IBAN (Çekim Testi İçin)">
                <input
                  value={simIban}
                  onChange={(e) => setSimIban(e.target.value)}
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                disabled={busy || !simBrandKey}
                onClick={() => simulateTraffic("deposit")}
                className="flex items-center gap-1.5 rounded-xl bg-[#14d99a] px-4 py-2 text-xs font-bold text-[#06281c] disabled:opacity-40"
              >
                <ArrowDownLeft size={14} /> Örnek Yatırım Gönder (Yatırım Masasına)
              </button>
              <button
                disabled={busy || !simBrandKey}
                onClick={() => simulateTraffic("withdrawal")}
                className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                <ArrowUpRight size={14} /> Örnek Çekim Gönder (Admin Havuzuna)
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function IntegrationPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <IntegrationInner />
    </Suspense>
  );
}
