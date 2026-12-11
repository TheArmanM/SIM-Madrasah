import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "SIM Madrasah",
  description:
    "Sistem Informasi Manajemen Madrasah multi-tenant untuk semua jenjang RA, MI, MTs, MA/MAK.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://images.pexels.com" />
      </head>
      <body className="min-h-full bg-[linear-gradient(180deg,#f4f7f2_0%,#eef4ee_45%,#f7f5ee_100%)] font-sans text-slate-900">
        {children}
      </body>
    </html>
  );
}
