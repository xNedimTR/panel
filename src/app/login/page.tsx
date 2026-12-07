"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Zap,
  ShieldCheck,
  Landmark,
  Webhook,
  User,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  Lock,
  Crown,
  Briefcase,
} from "lucide-react";
import { setSession, getSession } from "@/lib/session";
import { Modal, Field, inputCls } from "@/components/ui";

const DEMO = [
  {
    label: "Kurucu (Yönetici)",
    email: "kurucu",
    password: "admin123",
    icon: Crown,
    desc: "admin@betpanel.com • tüm masalar ve oranlar",
  },
  {
    label: "Finans Çalışanı",
    email: "elif",
    password: "finans123",
    icon: Briefcase,
    desc: "finans@betpanel.com • yatırım masası, dekontlu çekim",
  },
  {
    label: "Destek Çalışanı",
    email: "can",
    password: "destek123",
    icon: Briefcase,
    desc: "destek@betpanel.com • yatırım masası, dekontlu çekim",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(true);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetId, setResetId] = useState("");
  const [resetNote, setResetNote] = useState("");
  const [resetSending, setResetSending] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (getSession()) {
      router.replace("/panel/yatirimlar");
      return;
    }
    fetch("/api/seed", { method: "POST" })
      .catch(() => null)
      .finally(() => setSeeding(false));
  }, [router]);

  async function doLogin(
    e?: React.FormEvent,
    override?: { email: string; password: string }
  ) {
    e?.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: override?.email ?? identifier,
          password: override?.password ?? password,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Giriş başarısız.");
      setSession(data.user);
      router.replace("/panel/yatirimlar");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş başarısız.");
    } finally {
      setLoading(false);
    }
  }

  async function sendReset(e: React.FormEvent) {
    e.preventDefault();
    setResetSending(true);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: resetId, note: resetNote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResetOpen(false);
      setResetId("");
      setResetNote("");
      setNotice("Yetkililer en kısa sürede sizlere dönüş sağlayacaktır.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Talep gönderilemedi.");
    } finally {
      setResetSending(false);
    }
  }

  return (
    <div className="flex min-h-screen">
      <div className="login-grid relative hidden w-[48%] flex-col justify-between bg-[#080e1c] p-12 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#14d99a] text-[#07110c]">
            <Zap size={22} strokeWidth={2.6} fill="currentColor" />
          </div>
          <p className="text-xl font-extrabold tracking-tight text-white">PrimeVpay</p>
        </div>

        <div className="max-w-lg">
          <h1 className="text-[42px] font-extrabold leading-[1.15] tracking-tight text-white">
            Havale ve EFT
            <br />
            operasyonunuz tek masada.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-slate-400">
            Yatırım ve çekim taleplerini alt gruplara dağıtın, onaylayın ve sitelerinize
            anında bildirin.
          </p>

          <div className="mt-12 space-y-6">
            {[
              {
                icon: ShieldCheck,
                t: "Zorunlu iki adımlı doğrulama",
                d: "Her rol Authenticator koduyla girer.",
              },
              {
                icon: Landmark,
                t: "Manuel onaylı akış",
                d: "Her işlem yetkili personelin onayından geçer.",
              },
              {
                icon: Webhook,
                t: "İmzalı webhook bildirimleri",
                d: "Sonuç, sitenize HMAC imzasıyla iletilir.",
              },
            ].map((f) => (
              <div key={f.t} className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#1e3a4c] bg-[#0c1a24] text-[#14d99a]">
                  <f.icon size={18} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{f.t}</p>
                  <p className="text-sm text-slate-500">{f.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="flex items-center gap-2 text-xs text-slate-600">
          <Lock size={13} />
          Kapalı devre sistem. Hesaplar yalnızca kurucu tarafından açılır.
        </p>
      </div>

      <div className="flex w-full items-center justify-center bg-[#070b16] px-6 py-10 lg:w-[52%]">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14d99a] text-[#07110c]">
              <Zap size={20} fill="currentColor" />
            </div>
            <p className="text-lg font-extrabold text-white">PrimeVpay</p>
          </div>

          <h2 className="text-[28px] font-extrabold tracking-tight text-white">
            Hesabınıza giriş yapın
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Yönetici, personel veya iş ortağı kimliğinizle devam edin.
          </p>

          <form onSubmit={doLogin} className="mt-8 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-200">
                Kullanıcı adı veya e-posta
              </label>
              <div className="relative">
                <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full rounded-xl border border-[#243354] bg-[#0d1526] py-3 pl-10 pr-4 text-sm text-white outline-none focus:border-[#14d99a]/50 focus:ring-2 focus:ring-[#14d99a]/15"
                  autoComplete="username"
                  required
                />
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-200">Şifre</label>
                <button
                  type="button"
                  onClick={() => setResetOpen(true)}
                  className="text-xs font-medium text-slate-500 hover:text-[#14d99a]"
                >
                  Şifremi unuttum
                </button>
              </div>
              <div className="relative">
                <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#243354] bg-[#0d1526] py-3 pl-10 pr-11 text-sm text-white outline-none focus:border-[#14d99a]/50 focus:ring-2 focus:ring-[#14d99a]/15"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  aria-label="Şifreyi göster"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || seeding}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#14d99a] py-3.5 text-sm font-bold text-[#06281c] transition hover:bg-[#2ee7ad] disabled:opacity-50"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {seeding ? "Sistem hazırlanıyor..." : "Giriş yap"}
              {!loading && !seeding ? <ArrowRight size={16} /> : null}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-500">
            Yetkililer en kısa sürede sizlere dönüş sağlayacaktır.
          </p>
          {notice && (
            <div className="fade-in mt-3 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-3 text-center text-sm font-medium text-[#14d99a]">
              {notice}
            </div>
          )}

          <div className="mt-8">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Demo hesaplar — tek tıkla giriş
            </p>
            <div className="space-y-2">
              {DEMO.map((acc) => (
                <button
                  key={acc.email}
                  onClick={() => {
                    setIdentifier(acc.email);
                    setPassword(acc.password);
                    doLogin(undefined, acc);
                  }}
                  disabled={loading || seeding}
                  className="flex w-full items-center gap-3 rounded-xl border border-[#1a2740] bg-[#0d1526] px-4 py-3 text-left transition hover:border-[#14d99a]/40 disabled:opacity-50"
                >
                  <div className="rounded-lg bg-[#14d99a]/10 p-2 text-[#14d99a]">
                    <acc.icon size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-100">{acc.label}</p>
                    <p className="truncate text-xs text-slate-500">{acc.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Şifre Sıfırlama Talebi"
      >
        <p className="mb-5 text-sm leading-relaxed text-slate-400">
          Talebiniz sistem yöneticisine iletilir. Yönetici kimliğinizi doğruladıktan
          sonra size geçici bir şifre verir; ilk girişte yeni şifre belirlersiniz.
          Authenticator&apos;a da erişemiyorsanız notta belirtin.
        </p>
        <form onSubmit={sendReset} className="space-y-4">
          <Field label="Kullanıcı adı veya e-posta">
            <input
              value={resetId}
              onChange={(e) => setResetId(e.target.value)}
              className={inputCls}
              required
            />
          </Field>
          <Field label="Not (isteğe bağlı)">
            <input
              value={resetNote}
              onChange={(e) => setResetNote(e.target.value)}
              placeholder="Örn: Telefonumu kaybettim..."
              className={inputCls}
            />
          </Field>
          <button
            type="submit"
            disabled={resetSending}
            className="w-full rounded-xl bg-[#14d99a] py-3 text-sm font-bold text-[#06281c] hover:bg-[#2ee7ad] disabled:opacity-50"
          >
            {resetSending ? "Gönderiliyor..." : "Talep Gönder"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
