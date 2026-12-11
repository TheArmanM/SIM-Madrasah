import Link from "next/link";
import type { ReactNode } from "react";
import { requireSession, ROLE_LABEL } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";

const MENU = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/master/tahun-ajaran", label: "Tahun Ajaran" },
  { href: "/master/jenjang", label: "Jenjang & Rombel" },
  { href: "/master/mata-pelajaran", label: "Mata Pelajaran" },
  { href: "/master/guru", label: "Guru" },
  { href: "/master/siswa", label: "Siswa" },
  { href: "/jadwal", label: "Jadwal Pelajaran" },
  { href: "/absensi/siswa", label: "Absensi Siswa" },
  { href: "/absensi/guru", label: "Absensi Guru" },
  { href: "/jurnal", label: "Jurnal Mengajar" },
  { href: "/kalender", label: "Kalender Akademik" },
  { href: "/nilai", label: "Penilaian" },
  { href: "/rapor", label: "Rapor" },
  { href: "/ppdb", label: "PPDB" },
  { href: "/keuangan", label: "Keuangan" },
  { href: "/perpustakaan", label: "Perpustakaan" },
  { href: "/inventaris", label: "Inventaris" },
  { href: "/persuratan", label: "Persuratan" },
];

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requireSession();
  const isPlatform = !session.madrasahId;

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col bg-emerald-950 text-emerald-50 print:hidden">
        <div className="border-b border-emerald-900 px-5 py-5">
          <p className="text-lg font-bold">SIM Madrasah</p>
          <p className="mt-0.5 truncate text-xs text-emerald-300">
            {isPlatform
              ? "Platform (Super Admin)"
              : (session.madrasahNama ?? "Madrasah")}
          </p>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {(isPlatform ? MENU.slice(0, 1) : MENU).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-lg px-3 py-2 text-sm hover:bg-emerald-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-emerald-900 px-5 py-4 text-sm">
          <p className="font-semibold">{session.nama}</p>
          <p className="truncate text-xs text-emerald-300">{session.email}</p>
          <p className="mt-1 text-xs text-emerald-300">
            {session.isSuperAdmin && isPlatform
              ? "Super Admin"
              : session.role
                ? ROLE_LABEL[session.role]
                : ""}
          </p>
          <form action={logoutAction} className="mt-3">
            <button
              type="submit"
              className="w-full rounded-lg border border-emerald-800 px-3 py-1.5 text-sm hover:bg-emerald-900"
            >
              Keluar
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-8 py-8 print:px-0 print:py-0">{children}</main>
    </div>
  );
}
