import Link from "next/link";
import type { ReactNode } from "react";
import type { Role } from "@prisma/client";
import { requireSession, ROLE_LABEL } from "@/lib/auth";
import { jumlahNotifikasiBelumDibaca } from "@/lib/notifikasi";
import { logoutAction } from "@/app/actions/auth";
import { gantiMadrasah } from "@/app/actions/akun";
import { prisma } from "@/lib/prisma";

interface MenuItem {
  href: string;
  label: string;
  roles?: Role[]; // kosong = semua role tenant
}

const MENU_STAF: MenuItem[] = [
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
  { href: "/pengumuman", label: "Pengumuman" },
  { href: "/notifikasi", label: "Notifikasi" },
  {
    href: "/laporan",
    label: "Laporan Eksekutif",
    roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH"],
  },
  { href: "/pengguna", label: "Pengguna", roles: ["ADMIN_MADRASAH"] },
  {
    href: "/audit",
    label: "Audit Log",
    roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH"],
  },
  { href: "/akun", label: "Akun Saya" },
];

const MENU_PORTAL: MenuItem[] = [
  { href: "/portal", label: "Portal Saya" },
  { href: "/akun", label: "Akun Saya" },
  { href: "/pengumuman", label: "Pengumuman" },
  { href: "/notifikasi", label: "Notifikasi" },
  { href: "/kalender", label: "Kalender Akademik" },
];

const MENU_PLATFORM: MenuItem[] = [
  { href: "/dashboard", label: "Dashboard Platform" },
  { href: "/admin-platform", label: "Semua Madrasah" },
  { href: "/akun", label: "Akun Saya" },
];

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requireSession();
  const isPlatform = !session.madrasahId;
  const isPortal =
    session.role === "SISWA" || session.role === "WALI_MURID";
  const menu = isPlatform
    ? MENU_PLATFORM
    : isPortal
      ? MENU_PORTAL
      : MENU_STAF.filter(
          (item) => !item.roles || (session.role && item.roles.includes(session.role)),
        );
  const memberships = await prisma.membership.findMany({
    where: {
      userId: session.userId,
      isAktif: true,
      madrasah: { deletedAt: null, isAktif: true },
    },
    include: { madrasah: { select: { nama: true } } },
    orderBy: { createdAt: "asc" },
  });
  const belumDibaca = session.madrasahId
    ? await jumlahNotifikasiBelumDibaca(session.madrasahId, session.userId)
    : 0;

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
        {memberships.length > 1 ? (
          <form action={gantiMadrasah} className="border-b border-emerald-900 px-3 py-3">
            <label className="mb-1 block text-xs text-emerald-300" htmlFor="pemilih-madrasah">
              Pindah Madrasah
            </label>
            <div className="flex gap-2">
              <select
                id="pemilih-madrasah"
                name="membershipId"
                defaultValue={
                  memberships.find(
                    (m) => m.madrasahId === session.madrasahId && m.role === session.role,
                  )?.id ?? memberships[0].id
                }
                className="min-w-0 flex-1 rounded-lg border border-emerald-800 bg-emerald-900 px-2 py-1.5 text-sm text-emerald-50"
              >
                {memberships.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.madrasah.nama} — {ROLE_LABEL[m.role]}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-semibold text-emerald-950"
              >
                Pindah
              </button>
            </div>
          </form>
        ) : null}
        <nav className="flex-1 space-y-1 px-3 py-4">
          {menu.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-emerald-900"
            >
              <span>{item.label}</span>
              {item.href === "/notifikasi" && belumDibaca > 0 ? (
                <span
                  aria-label={`${belumDibaca} notifikasi belum dibaca`}
                  className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-emerald-950"
                >
                  {belumDibaca > 99 ? "99+" : belumDibaca}
                </span>
              ) : null}
            </Link>
          ))}
          {session.isSuperAdmin && !isPlatform ? (
            <Link
              href="/admin-platform"
              className="block rounded-lg px-3 py-2 text-sm hover:bg-emerald-900"
            >
              Semua Madrasah (Platform)
            </Link>
          ) : null}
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
