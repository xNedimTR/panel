import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "PrimeVpay — Havale / EFT Operasyon Masası",
  description:
    "Yatırım ve çekim taleplerini alt gruplara dağıtın, onaylayın ve sitelerinize anında bildirin.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr">
      <body className="bg-[#070b16] text-slate-100 antialiased">{children}</body>
    </html>
  );
}
