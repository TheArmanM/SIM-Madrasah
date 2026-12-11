import Link from "next/link";

const TAUTAN = [
  { href: "/keuangan", label: "Ringkasan" },
  { href: "/keuangan/jenis", label: "Jenis Tagihan" },
  { href: "/keuangan/tagihan", label: "Tagihan" },
  { href: "/keuangan/pembayaran", label: "Pembayaran" },
  { href: "/keuangan/kas", label: "Kas" },
];

export function KeuanganNav() {
  return (
    <nav className="mb-6 flex flex-wrap gap-2 print:hidden">
      {TAUTAN.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-900 hover:bg-emerald-100"
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
