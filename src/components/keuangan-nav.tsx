"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TAUTAN = [
  { href: "/keuangan", label: "Ringkasan" },
  { href: "/keuangan/jenis", label: "Jenis Tagihan" },
  { href: "/keuangan/tagihan", label: "Tagihan" },
  { href: "/keuangan/pembayaran", label: "Pembayaran" },
  { href: "/keuangan/kas", label: "Kas" },
];

export function KeuanganNav() {
  const pathname = usePathname();
  const aktif = TAUTAN.filter(
    (t) => pathname === t.href || pathname.startsWith(`${t.href}/`),
  ).sort((a, b) => b.href.length - a.href.length)[0];

  return (
    <nav
      aria-label="Menu keuangan"
      className="animate-naik mb-5 flex gap-1.5 overflow-x-auto sm:mb-6 sm:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-2xl border border-emerald-900/[0.07] bg-white/80 p-1.5 shadow-sm backdrop-blur print:hidden"
    >
      {TAUTAN.map((t) => {
        const isAktif = aktif?.href === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={isAktif ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-xl px-3.5 py-2 text-sm sm:min-h-0 font-medium transition duration-300 focus-visible:outline-2 focus-visible:outline-emerald-700 ${
              isAktif
                ? "bg-gradient-to-br from-emerald-700 to-emerald-900 font-semibold text-white shadow-md shadow-emerald-900/20"
                : "text-emerald-950/75 hover:bg-emerald-50 hover:text-emerald-950"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
