import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SIM Sekolah — Sistem Informasi Manajemen Sekolah & Madrasah",
  description:
    "SIM Sekolah multi-tenant untuk SD, SMP, SMA, SMK dan segmen SIM Madrasah RA, MI, MTs, MA/MAK: PPDB, absensi, SPP, nilai/rapor, dan portal wali.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`h-full antialiased ${plusJakartaSans.variable} ${fraunces.variable}`}>
      <head>
        <link rel="preconnect" href="https://images.pexels.com" />
      </head>
      <body className="min-h-full bg-[linear-gradient(180deg,#f4f7f2_0%,#eef4ee_45%,#f7f5ee_100%)] font-sans text-slate-900">
        {children}
      </body>
    </html>
  );
}
