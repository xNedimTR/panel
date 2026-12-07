"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Wallet,
  ArrowUpRight,
  Scale,
  Plus,
} from "lucide-react";
import { Card, Modal, Field, inputCls, Spinner } from "@/components/ui";
import { getSession } from "@/lib/session";
import type { Brand, Group } from "@/lib/types";

export default function ManualPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"deposit" | "withdrawal">("deposit");
  const [brandId, setBrandId] = useState(0);
  const [amount, setAmount] = useState("");
  const [fullName, setFullName] = useState("");
  const [groupId, setGroupId] = useState(0);
  const [iban, setIban] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [userName, setUserName] = useState("");

  useEffect(() => {
    const u = getSession();
    if (u && u.role !== "admin") {
      router.replace("/panel/yatirimlar");
      return;
    }
    if (u) setUserName(u.name);
    fetch("/api/groups")
      .then((r) => r.json())
      .then((d) => {
        setBrands(d.brands ?? []);
        setGroups(d.groups ?? []);
        setBrandId(d.brands?.[0]?.id ?? 0);
      })
      .finally(() => setReady(true));
  }, [router]);

  async function submit() {
    setBusy(true);
    try {
      const url = kind === "deposit" ? "/api/deposits" : "/api/withdrawals";
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: parseInt(amount, 10),
          fullName,
          brandId,
          groupId: groupId || null,
          iban,
          createdBy: userName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOpen(false);
      setAmount("");
      setFullName("");
      setIban("");
      setToast(
        kind === "deposit"
          ? "Manuel yatırım oluşturuldu ve yatırım masasına düştü."
          : "Manuel çekim oluşturuldu."
      );
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Hata");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <Spinner />;

  return (
    <div>
      {toast && (
        <div className="fade-in mb-4 rounded-xl border border-[#14d99a]/30 bg-[#14d99a]/10 px-4 py-3 text-sm text-[#14d99a]">
          {toast}
        </div>
      )}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">+ Manuel İşlem Masası</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sistem dışı bakiye ekleme/düzeltme, tekil çekim oluşturma ve acil finansal kayıtlar.
          </p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-xl bg-[#14d99a] px-4 py-2.5 text-sm font-bold text-[#06281c]"
        >
          <Plus size={16} /> Yeni Manuel İşlem Oluştur
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex flex-col p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14d99a]/10 text-[#14d99a]">
            <Wallet size={18} />
          </div>
          <h3 className="mt-4 text-sm font-bold text-white">Manuel Bakiye Yükleme</h3>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-500">
            Üye yatırım yapmıştır ama sitede «yatırım yaptım»a basmamıştır; finans
            ekibine düşmeyen işlemler için yalnızca kurucu manuel yatırım oluşturur.
          </p>
          <button
            onClick={() => {
              setKind("deposit");
              setOpen(true);
            }}
            className="mt-5 w-full rounded-xl border border-[#1a2740] py-2.5 text-sm font-semibold text-[#14d99a] hover:border-[#14d99a]/40"
          >
            İşlem Başlat
          </button>
        </Card>

        <Card className="flex flex-col p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300">
            <ArrowUpRight size={18} />
          </div>
          <h3 className="mt-4 text-sm font-bold text-white">Manuel Çekim</h3>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-500">
            Site panelinden geçmeden doğrudan admin yetkisiyle havuza veya personele
            çekim görevi yönlendirir.
          </p>
          <button
            onClick={() => {
              setKind("withdrawal");
              setOpen(true);
            }}
            className="mt-5 w-full rounded-xl border border-[#1a2740] py-2.5 text-sm font-semibold text-slate-200 hover:border-violet-400/40"
          >
            İşlem Başlat
          </button>
        </Card>

        <Card className="flex flex-col p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-300">
            <Scale size={18} />
          </div>
          <h3 className="mt-4 text-sm font-bold text-white">Kasa &amp; Mutabakat Düzeltmesi</h3>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-500">
            PIN korumalı bakiye virmanı veya mutabakat açığı giderme kayıtları girer.
          </p>
          <Link
            href="/panel/mutabakat"
            className="mt-5 block w-full rounded-xl border border-[#1a2740] py-2.5 text-center text-sm font-semibold text-amber-300 hover:border-amber-400/40"
          >
            PIN ile Düzelt
          </Link>
        </Card>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Manuel İşlem Girişi">
        <div className="space-y-4">
          <Field label="İşlem Türü">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as "deposit" | "withdrawal")}
              className={inputCls}
            >
              <option value="deposit">Yatırım (Müşteri Sistem)</option>
              <option value="withdrawal">Çekim</option>
            </select>
          </Field>
          <Field label="Marka / Site">
            <select
              value={brandId}
              onChange={(e) => setBrandId(parseInt(e.target.value, 10))}
              className={inputCls}
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tutar (₺)">
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Örn: 2500..."
              className={inputCls}
            />
          </Field>
          <Field label="Müşteri Ad Soyad">
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ad Soyad"
              className={inputCls}
            />
          </Field>
          {kind === "withdrawal" && (
            <Field label="Müşteri IBAN">
              <input value={iban} onChange={(e) => setIban(e.target.value)} className={inputCls} />
            </Field>
          )}
          <Field label="Hedef / Atanan Alt Grup">
            <select
              value={groupId}
              onChange={(e) => setGroupId(parseInt(e.target.value, 10))}
              className={inputCls}
            >
              <option value={0}>Akıllı dağıtıma bırak</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setOpen(false)}
              className="rounded-xl border border-[#243354] px-4 py-2 text-sm text-slate-300"
            >
              Vazgeç
            </button>
            <button
              disabled={busy || !fullName || !amount}
              onClick={submit}
              className="rounded-xl bg-[#14d99a] px-4 py-2 text-sm font-bold text-[#06281c] disabled:opacity-40"
            >
              Kaydet &amp; Oluştur
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
