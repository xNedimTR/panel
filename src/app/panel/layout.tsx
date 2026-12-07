"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Shield,
  ChevronDown,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  LayoutGrid,
  Users,
  Landmark,
  Scale,
  Dices,
  Radio,
  UserCog,
  Bell,
  ShieldCheck,
  LogOut,
  RefreshCw,
  Fingerprint,
  Ban,
  ScrollText,
  FileSpreadsheet,
  Plug,
  BookOpen,
  Settings,
} from "lucide-react";
import { clearSession, getSession } from "@/lib/session";
import type { SessionUser } from "@/lib/types";

interface DropItem {
  href: string;
  label: string;
  desc: string;
  icon: typeof ArrowDownLeft;
  adminOnly?: boolean;
}

const ISLEMLER: DropItem[] = [
  { href: "/panel/yatirimlar", label: "Yatırım Masası", desc: "Bekleyen, onaylanan ve reddedilen yatırımlar", icon: ArrowDownLeft },
  { href: "/panel/cekimler", label: "Çekim Masası", desc: "Dağıtım bekleyen, gruba atanan, dekontlu", icon: ArrowUpRight },
  { href: "/panel/manuel", label: "Manuel İşlem", desc: "Elle yatırım / çekim kaydı", icon: Plus, adminOnly: true },
  { href: "/panel", label: "Genel Özet", desc: "Günlük hacim ve grup doluluğu", icon: LayoutGrid },
];

const HAVUZ: DropItem[] = [
  { href: "/panel/havuz", label: "IBAN Havuzu & Limitler", desc: "Doluluk, kota ve hesap dondurma", icon: Landmark, adminOnly: true },
  { href: "/panel/kullanicilar", label: "Tüm Kullanıcılar", desc: "Yönetici, site ve çalışan hesapları", icon: UserCog, adminOnly: true },
  { href: "/panel/gruplar", label: "Gruplar & Çalışanlar", desc: "Çalışan giriş, şifre ve 2FA", icon: Users, adminOnly: true },
  { href: "/panel/dagitim", label: "Dağıtım Kuralları", desc: "Ağırlıklar ve tutar aralıkları", icon: Dices, adminOnly: true },
];

const GUVENLIK: DropItem[] = [
  { href: "/panel/oyuncular", label: "Oyuncu Profilleri", desc: "IP bazlı kimlik ve risk skoru", icon: Fingerprint, adminOnly: true },
  { href: "/panel/kara-liste", label: "Kara Liste", desc: "Engelli kullanıcı, IBAN ve isimler", icon: Ban, adminOnly: true },
  { href: "/panel/denetim", label: "Denetim Günlüğü", desc: "Kim, ne zaman, ne yaptı", icon: ScrollText, adminOnly: true },
];

const FINANS: DropItem[] = [
  { href: "/panel/mutabakat", label: "Kasa & Mutabakat", desc: "Marka ve grup bakiyeleri", icon: Scale },
  { href: "/panel/raporlar", label: "Raporlar", desc: "Filtreli liste ve Excel dışa aktarma", icon: FileSpreadsheet },
  { href: "/panel/entegrasyon", label: "API & Ödeme Sayfası", desc: "Marka anahtarları ve checkout ayarları", icon: Settings, adminOnly: true },
];

const ENTEGRASYON: DropItem[] = [
  { href: "/panel/entegrasyon", label: "Siteler & API", desc: "API anahtarları, webhook ve teslim logları", icon: Plug, adminOnly: true },
  { href: "/panel/entegrasyon?guide=1", label: "Site Ekleme Öğreticisi", desc: "Site entegrasyonu, yatırım ve çekim akışı", icon: BookOpen, adminOnly: true },
];

const BAHIS: DropItem[] = [
  { href: "/panel/bahis-oyuncular", label: "Oyuncu Kazanma Oranları", desc: "Kişiye özel kazanma ihtimali", icon: Users, adminOnly: true },
  { href: "/panel/oyunlar", label: "Oyunlar & Oranlar", desc: "RTP ve kazanma/kaybetme oranları", icon: Dices, adminOnly: true },
  { href: "/panel/bahisler", label: "Canlı Bahisler", desc: "Olasılık motoru ve bahis akışı", icon: Radio, adminOnly: true },
  { href: "/panel/calisanlar", label: "Çalışanlar", desc: "Personel ve yetkiler", icon: UserCog, adminOnly: true },
];

function Drop({
  label,
  items,
  user,
  pathname,
}: {
  label: string;
  items: DropItem[];
  user: SessionUser;
  pathname: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const visible = items.filter((i) => !i.adminOnly || user.role === "admin");
  const active = visible.some(
    (i) =>
      pathname === i.href.split("?")[0] ||
      (i.href !== "/panel" && pathname.startsWith(i.href.split("?")[0]))
  );

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  if (!visible.length) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
          active || open ? "bg-white/5 text-white" : "text-slate-400 hover:text-white"
        }`}
      >
        {label}
        <ChevronDown size={14} className={open ? "rotate-180" : ""} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-[#243354] bg-[#10192c] py-1.5 shadow-2xl">
          {visible.map((i) => (
            <Link
              key={i.href + i.label}
              href={i.href}
              onClick={() => setOpen(false)}
              className="flex items-start gap-3 px-3.5 py-2.5 hover:bg-white/5"
            >
              <i.icon size={16} className="mt-0.5 text-[#14d99a]" />
              <div>
                <p className="text-sm font-semibold text-slate-100">{i.label}</p>
                <p className="text-xs text-slate-500">{i.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PanelLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const u = getSession();
    if (!u) {
      router.replace("/login");
      return;
    }
    setUser(u);
  }, [router]);

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070b16]">
        <RefreshCw className="animate-spin text-[#14d99a]" size={22} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070b16]">
      <header className="sticky top-0 z-40 border-b border-[#1a2740] bg-[#0a1220]/95 backdrop-blur">
        <div className="flex h-14 items-center gap-2 px-4">
          <Link href="/panel/yatirimlar" className="mr-4 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f5a623] text-[#3a2200]">
              <Shield size={16} strokeWidth={2.6} />
            </div>
            <span className="text-[15px] font-extrabold tracking-tight text-white">
              PrimeVpay
            </span>
          </Link>

          <nav className="hidden items-center gap-0.5 md:flex">
            <Drop label="İşlemler" items={ISLEMLER} user={user} pathname={pathname} />
            <Drop label="Havuz" items={HAVUZ} user={user} pathname={pathname} />
            <Drop label="Güvenlik" items={GUVENLIK} user={user} pathname={pathname} />
            <Drop label="Finans" items={FINANS} user={user} pathname={pathname} />
            <Drop label="Entegrasyon" items={ENTEGRASYON} user={user} pathname={pathname} />
            {user.role === "admin" && (
              <Drop label="Bahis" items={BAHIS} user={user} pathname={pathname} />
            )}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-lg border border-[#243354] bg-[#10192c] px-3 py-1 text-xs font-medium text-slate-300 sm:inline">
              {user.username || user.name.split(" ")[0].toLowerCase()}
            </span>
            <Link
              href="/panel/denetim"
              className="hidden items-center gap-1.5 rounded-lg border border-[#243354] bg-[#10192c] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white sm:flex"
            >
              <Bell size={13} /> Güncellemeler
            </Link>
            <Link
              href="/panel/kara-liste"
              className="hidden items-center gap-1.5 rounded-lg border border-[#243354] bg-[#10192c] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white lg:flex"
            >
              <ShieldCheck size={13} /> Güvenlik &amp; 2FA
            </Link>
            <button
              onClick={() => {
                clearSession();
                router.replace("/login");
              }}
              className="flex items-center gap-1.5 rounded-lg border border-[#243354] bg-[#10192c] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-rose-300"
            >
              <LogOut size={13} /> Çıkış
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">{children}</main>
    </div>
  );
}
