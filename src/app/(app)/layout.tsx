import type { ReactNode } from "react";
import type { Role } from "@prisma/client";
import { requireSession, ROLE_LABEL } from "@/lib/auth";
import { jumlahNotifikasiBelumDibaca } from "@/lib/notifikasi";
import { logoutAction } from "@/app/actions/auth";
import { gantiMadrasah } from "@/app/actions/akun";
import { prisma } from "@/lib/prisma";
import {
  AppShell,
  type MenuGrupShell,
  type MenuItemShell,
} from "@/components/app-shell";

interface MenuItem extends MenuItemShell {
  roles?: Role[]; // kosong = semua role tenant
}

const GRUP_STAF: { judul: string; items: MenuItem[] }[] = [
  {
    judul: "Utama",
    items: [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/pengumuman", label: "Pengumuman" },
      { href: "/notifikasi", label: "Notifikasi" },
      { href: "/kalender", label: "Kalender Akademik" },
    ],
  },
  {
    judul: "Akademik",
    items: [
      { href: "/master/tahun-ajaran", label: "Tahun Ajaran" },
      { href: "/master/jenjang", label: "Jenjang & Rombel" },
      { href: "/master/mata-pelajaran", label: "Mata Pelajaran" },
      { href: "/master/guru", label: "Guru" },
      { href: "/master/siswa", label: "Siswa" },
      { href: "/jadwal", label: "Jadwal Pelajaran" },
      { href: "/absensi/siswa", label: "Absensi Siswa" },
      { href: "/absensi/guru", label: "Absensi Guru" },
      { href: "/jurnal", label: "Jurnal Mengajar" },
      { href: "/nilai", label: "Penilaian" },
      { href: "/rapor", label: "Rapor" },
    ],
  },
  {
    judul: "Layanan",
    items: [
      { href: "/ppdb", label: "PPDB" },
      { href: "/keuangan", label: "Keuangan" },
      { href: "/perpustakaan", label: "Perpustakaan" },
      { href: "/inventaris", label: "Inventaris" },
      { href: "/persuratan", label: "Persuratan" },
    ],
  },
  {
    judul: "Sistem",
    items: [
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
    ],
  },
];

const GRUP_PORTAL: MenuGrupShell[] = [
  {
    judul: "Utama",
    items: [
      { href: "/portal", label: "Portal Saya" },
      { href: "/pengumuman", label: "Pengumuman" },
      { href: "/notifikasi", label: "Notifikasi" },
      { href: "/kalender", label: "Kalender Akademik" },
    ],
  },
  { judul: "Sistem", items: [{ href: "/akun", label: "Akun Saya" }] },
];

const GRUP_PLATFORM: MenuGrupShell[] = [
  {
    judul: "Utama",
    items: [
      { href: "/dashboard", label: "Dashboard Platform" },
      { href: "/admin-platform", label: "Semua Madrasah" },
    ],
  },
  { judul: "Sistem", items: [{ href: "/akun", label: "Akun Saya" }] },
];

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requireSession();
  const isPlatform = !session.madrasahId;
  const isPortal =
    session.role === "SISWA" || session.role === "WALI_MURID";

  let grupMenu: MenuGrupShell[];
  if (isPlatform) {
    grupMenu = GRUP_PLATFORM;
  } else if (isPortal) {
    grupMenu = GRUP_PORTAL;
  } else {
    grupMenu = GRUP_STAF.map((grup) => ({
      judul: grup.judul,
      items: grup.items
        .filter(
          (item) =>
            !item.roles ||
            (session.role && item.roles.includes(session.role)),
        )
        .map(({ href, label }) => ({ href, label })),
    })).filter((grup) => grup.items.length > 0);
    if (session.isSuperAdmin) {
      grupMenu = grupMenu.map((grup) =>
        grup.judul === "Sistem"
          ? {
              ...grup,
              items: [
                { href: "/admin-platform", label: "Semua Madrasah (Platform)" },
                ...grup.items,
              ],
            }
          : grup,
      );
    }
  }

  const [memberships, belumDibaca, tahunAktif] = await Promise.all([
    prisma.membership.findMany({
      where: {
        userId: session.userId,
        isAktif: true,
        madrasah: { deletedAt: null, isAktif: true },
      },
      include: { madrasah: { select: { nama: true } } },
      orderBy: { createdAt: "asc" },
    }),
    session.madrasahId
      ? jumlahNotifikasiBelumDibaca(session.madrasahId, session.userId)
      : Promise.resolve(0),
    session.madrasahId
      ? prisma.tahunAjaran.findFirst({
          where: { madrasahId: session.madrasahId, isAktif: true, deletedAt: null },
          select: { nama: true },
        })
      : Promise.resolve(null),
  ]);

  return (
    <AppShell
      grupMenu={grupMenu}
      madrasahNama={
        isPlatform
          ? "Platform (Super Admin)"
          : (session.madrasahNama ?? "Madrasah")
      }
      tahunAjaran={tahunAktif?.nama ?? null}
      nama={session.nama}
      email={session.email}
      peran={
        session.isSuperAdmin && isPlatform
          ? "Super Admin"
          : session.role
            ? ROLE_LABEL[session.role]
            : ""
      }
      belumDibaca={belumDibaca}
      memberships={memberships.map((m) => ({
        id: m.id,
        label: `${m.madrasah.nama} — ${ROLE_LABEL[m.role]}`,
      }))}
      membershipAktifId={
        memberships.find(
          (m) => m.madrasahId === session.madrasahId && m.role === session.role,
        )?.id ?? null
      }
      gantiMadrasahAction={gantiMadrasah}
      logoutAction={logoutAction}
    >
      {children}
    </AppShell>
  );
}
