import type { ReactNode } from "react";
import type { Role } from "@prisma/client";
import { getSession, validasiTenant } from "@/lib/auth";
import { keluarTenantBantuan } from "@/app/actions/hybrid";
import { fiturAktifTenant } from "@/lib/fitur";
import { jumlahNotifikasiBelumDibaca } from "@/lib/notifikasi";
import { logoutAction } from "@/app/actions/auth";
import { gantiMadrasah } from "@/app/actions/akun";
import { prisma } from "@/lib/prisma";
import { getTahunAjaranAktif } from "@/lib/konteks";
import { brandDariHost } from "@/lib/host-brand";
import {
  brandTema,
  labelRoleTema,
  satuanTenant,
  temaDariJenjang,
  type TemaTenant,
} from "@/lib/tema-tenant";
import {
  AppShell,
  type MenuGrupShell,
  type MenuItemShell,
} from "@/components/app-shell";

interface MenuItem extends MenuItemShell {
  roles?: Role[]; // kosong = semua role tenant
  fitur?: string; // kode fitur tambahan yang harus aktif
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
      { href: "/master/jenjang", label: "Kelas & Rombel" },
      { href: "/master/mata-pelajaran", label: "Mata Pelajaran" },
      { href: "/master/guru", label: "Guru" },
      { href: "/master/siswa", label: "Siswa" },
      { href: "/jadwal", label: "Jadwal Pelajaran" },
      { href: "/absensi/siswa", label: "Absensi Siswa" },
      { href: "/absensi/guru", label: "Absensi Guru" },
      { href: "/jurnal", label: "Jurnal Mengajar" },
      { href: "/nilai", label: "Penilaian" },
      { href: "/rapor", label: "Rapor" },
      { href: "/cbt", label: "CBT / Ujian Online", fitur: "CBT_UJIAN_ONLINE", roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU"] },
      { href: "/lms", label: "LMS / Kelas Online", fitur: "LMS_KELAS_ONLINE", roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU"] },
    ],
  },
  {
    judul: "Layanan",
    items: [
      { href: "/ppdb", label: "PPDB" },
      { href: "/keuangan", label: "Keuangan" },
      { href: "/perpustakaan", label: "Perpustakaan", fitur: "PERPUSTAKAAN" },
      { href: "/inventaris", label: "Inventaris", fitur: "INVENTARIS" },
      { href: "/persuratan", label: "Persuratan", fitur: "PERSURATAN" },
      {
        href: "/berkas",
        label: "Berkas & Foto",
        fitur: "UPLOAD_BERKAS",
        roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA"],
      },
      {
        href: "/landing",
        label: "Landing Page",
        fitur: "LANDING_PAGE_MADRASAH",
        roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH"],
      },
      {
        href: "/domain-khusus",
        label: "Domain Khusus",
        fitur: "DOMAIN_KHUSUS",
        roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH"],
      },
      {
        href: "/notifikasi-whatsapp",
        label: "Notifikasi WhatsApp",
        fitur: "NOTIFIKASI_WHATSAPP",
        roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA", "BENDAHARA"],
      },
      {
        href: "/keuangan/pembayaran-demo",
        label: "Pembayaran SPP Demo",
        fitur: "PAYMENT_GATEWAY_SPP",
        roles: ["BENDAHARA", "ADMIN_MADRASAH", "KEPALA_MADRASAH"],
      },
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
        href: "/privasi-data",
        label: "Privasi & Data",
        roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH"],
      },
      {
        href: "/audit",
        label: "Audit Log",
        roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH"],
      },
      {
        href: "/setup-awal",
        label: "Setup Awal & Demo",
        roles: ["ADMIN_MADRASAH", "KEPALA_MADRASAH"],
      },
      { href: "/akun", label: "Akun Saya" },
    ],
  },
];

const GRUP_PORTAL: { judul: string; items: MenuItem[] }[] = [
  {
    judul: "Utama",
    items: [
      { href: "/portal", label: "Portal Saya" },
      { href: "/cbt", label: "CBT / Ujian Online", fitur: "CBT_UJIAN_ONLINE" },
      { href: "/lms", label: "LMS / Kelas Online", fitur: "LMS_KELAS_ONLINE" },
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
      { href: "/operator", label: "Konsol Operator" },
      { href: "/setup-awal", label: "Setup Awal & Demo" },
    ],
  },
  { judul: "Sistem", items: [{ href: "/akun", label: "Akun Saya" }] },
];

export default async function AppLayout({ children }: { children: ReactNode }) {
  const mentah = await getSession();
  // Tanpa sesi, hanya halaman yang memang dirancang publik terbatas
  // (setup awal dengan kode sekali pakai selagi belum ada operator)
  // yang dapat tampil; halaman lain menjaga dirinya dengan
  // requireSession/requireRole dan mengalihkan ke /login.
  if (!mentah) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        {children}
      </main>
    );
  }
  // Validasi konteks tenant; bila tidak sah, menu platform/akun saja yang
  // tampil dan halaman tujuan akan mengarahkan keluar konteks.
  const hasilTenant = mentah.madrasahId ? await validasiTenant(mentah) : null;
  const session = hasilTenant?.session ?? mentah;
  const isPlatform = !session.madrasahId || !hasilTenant;
  const isPortal =
    session.role === "SISWA" || session.role === "WALI_MURID";

  const fiturAktif = hasilTenant
    ? await fiturAktifTenant(session.madrasahId!)
    : new Set<string>();
  let grupMenu: MenuGrupShell[];
  if (isPlatform) {
    grupMenu = GRUP_PLATFORM;
  } else if (isPortal) {
    grupMenu = GRUP_PORTAL.map((grup) => ({
      judul: grup.judul,
      items: grup.items.filter((item) => !item.fitur || fiturAktif.has(item.fitur)).map(({ href, label }) => ({ href, label })),
    }));
  } else {
    grupMenu = GRUP_STAF.map((grup) => ({
      judul: grup.judul,
      items: grup.items
        .filter(
          (item) =>
            (!item.roles ||
              (session.role && item.roles.includes(session.role))) &&
            (!item.fitur || fiturAktif.has(item.fitur)),
        )
        .map(({ href, label }) => ({ href, label })),
    })).filter((grup) => grup.items.length > 0);
    if (session.isOperator && !session.aksesBantuanId) {
      grupMenu = grupMenu.map((grup) =>
        grup.judul === "Sistem"
          ? {
              ...grup,
              items: [
                { href: "/operator", label: "Operator Platform" },
                ...grup.items,
              ],
            }
          : grup,
      );
    }
  }

  const hostBrand = await brandDariHost();
  const jenjangAktif = hasilTenant
    ? (
        await prisma.jenjang.findMany({
          where: { madrasahId: session.madrasahId!, isAktif: true },
          select: { kode: true },
        })
      ).map((j) => j.kode)
    : [];
  // Operator mengelola sekolah umum + madrasah: tema netral SIM Sekolah.
  const tema: TemaTenant = isPlatform
    ? "sekolah"
    : temaDariJenjang(jenjangAktif, hostBrand);
  const satuan = isPlatform
    ? "sekolah/madrasah"
    : satuanTenant(jenjangAktif, hostBrand);

  const [memberships, belumDibaca, tahunAktif] = await Promise.all([
    prisma.membership.findMany({
      where: {
        userId: session.userId,
        isAktif: true,
        madrasah: { deletedAt: null },
      },
      include: {
        madrasah: {
          select: {
            nama: true,
            jenjang: { where: { isAktif: true }, select: { kode: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    hasilTenant
      ? jumlahNotifikasiBelumDibaca(session.madrasahId!, session.userId)
      : Promise.resolve(0),
    hasilTenant
      ? getTahunAjaranAktif(session.madrasahId!)
      : Promise.resolve(null),
  ]);

  return (
    <AppShell
      tema={tema}
      brandNama={brandTema(tema)}
      satuan={satuan}
      grupMenu={grupMenu}
      madrasahNama={
        isPlatform
          ? "Operator Platform"
          : (session.madrasahNama ?? "Sekolah/Madrasah")
      }
      tahunAjaran={tahunAktif?.nama ?? null}
      nama={session.nama}
      email={session.email}
      peran={
        session.aksesBantuanId
          ? "Operator (Izin Bantuan)"
          : session.isOperator && isPlatform
            ? "Operator Platform"
            : session.role
              ? labelRoleTema(session.role, tema)
              : ""
      }
      belumDibaca={belumDibaca}
      memberships={memberships.map((m) => ({
        id: m.id,
        label: `${m.madrasah.nama} — ${labelRoleTema(
          m.role,
          temaDariJenjang(
            m.madrasah.jenjang.map((j) => j.kode),
            hostBrand,
          ),
        )}`,
      }))}
      membershipAktifId={
        memberships.find(
          (m) => m.madrasahId === session.madrasahId && m.role === session.role,
        )?.id ?? null
      }
      gantiMadrasahAction={gantiMadrasah}
      logoutAction={logoutAction}
    >
      {session.aksesBantuanId ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p>
            Anda masuk sebagai <strong>Operator Platform</strong> dengan izin
            bantuan sementara dari {satuan} ini. Pemakaian akses tercatat di
            audit log dan berakhir otomatis saat izin dicabut/kedaluwarsa.
          </p>
          <form action={keluarTenantBantuan}>
            <button
              type="submit"
              className="min-h-10 rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-amber-500"
            >
              Keluar dari Tenant
            </button>
          </form>
        </div>
      ) : null}
      {children}
    </AppShell>
  );
}
