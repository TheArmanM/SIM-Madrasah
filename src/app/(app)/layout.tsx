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
  fitur?: string; // kode fitur tambahan yang harus aktif
}

/**
 * Menu staf per role: ramping dan berkelompok jelas. Setiap role hanya
 * melihat menu pekerjaannya; Setup Awal & Demo tidak pernah tampil di
 * menu tenant (hanya konsol operator platform / bootstrap awal).
 */
type RoleStaf = Exclude<Role, "SISWA" | "WALI_MURID">;

const MENU_PER_ROLE: Record<RoleStaf, { judul: string; items: MenuItem[] }[]> = {
  ADMIN_MADRASAH: [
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
      judul: "Data & Akademik",
      items: [
        { href: "/impor-data", label: "Impor Data" },
        { href: "/master/siswa", label: "Siswa" },
        { href: "/master/guru", label: "Guru" },
        { href: "/master/jenjang", label: "Kelas & Rombel" },
        { href: "/master/mata-pelajaran", label: "Mata Pelajaran" },
        { href: "/jadwal", label: "Jadwal Pelajaran" },
        { href: "/absensi/siswa", label: "Absensi Siswa" },
        { href: "/absensi/guru", label: "Absensi Guru" },
        { href: "/jurnal", label: "Jurnal Mengajar" },
        { href: "/nilai", label: "Penilaian" },
        { href: "/rapor", label: "Rapor" },
        { href: "/cbt", label: "CBT / Ujian Online", fitur: "CBT_UJIAN_ONLINE" },
        { href: "/lms", label: "LMS / Kelas Online", fitur: "LMS_KELAS_ONLINE" },
      ],
    },
    {
      judul: "Layanan",
      items: [
        { href: "/ppdb", label: "PPDB" },
        { href: "/keuangan", label: "Keuangan" },
        { href: "/keuangan/pembayaran", label: "Pembayaran SPP" },
        {
          href: "/keuangan/pembayaran-demo",
          label: "Tinjau Pembayaran SPP",
          fitur: "PAYMENT_GATEWAY_SPP",
        },
        {
          href: "/notifikasi-whatsapp",
          label: "Notifikasi WhatsApp",
          fitur: "NOTIFIKASI_WHATSAPP",
        },
        { href: "/perpustakaan", label: "Perpustakaan", fitur: "PERPUSTAKAAN" },
        { href: "/inventaris", label: "Inventaris", fitur: "INVENTARIS" },
        { href: "/persuratan", label: "Persuratan", fitur: "PERSURATAN" },
        { href: "/berkas", label: "Berkas & Foto", fitur: "UPLOAD_BERKAS" },
        { href: "/landing", label: "Landing Page", fitur: "LANDING_PAGE_MADRASAH" },
        { href: "/domain-khusus", label: "Domain Khusus", fitur: "DOMAIN_KHUSUS" },
      ],
    },
    {
      judul: "Pengaturan",
      items: [
        { href: "/master/tahun-ajaran", label: "Tahun Ajaran" },
        { href: "/laporan", label: "Laporan Eksekutif" },
        { href: "/pengguna", label: "Pengguna" },
        { href: "/privasi-data", label: "Privasi & Data" },
        { href: "/audit", label: "Audit Log" },
        { href: "/akun", label: "Akun Saya" },
      ],
    },
  ],
  KEPALA_MADRASAH: [
    {
      judul: "Utama",
      items: [
        { href: "/dashboard", label: "Dashboard Keputusan" },
        { href: "/pengumuman", label: "Pengumuman" },
        { href: "/kalender", label: "Kalender Akademik" },
      ],
    },
    {
      judul: "Keputusan & Pantauan",
      items: [
        { href: "/laporan", label: "Laporan Eksekutif" },
        { href: "/ppdb", label: "PPDB" },
        { href: "/keuangan", label: "Keuangan" },
        { href: "/keuangan/pembayaran", label: "Pembayaran SPP" },
        {
          href: "/keuangan/pembayaran-demo",
          label: "Tinjau Pembayaran SPP",
          fitur: "PAYMENT_GATEWAY_SPP",
        },
        {
          href: "/landing",
          label: "Persetujuan Landing Page",
          fitur: "LANDING_PAGE_MADRASAH",
        },
        { href: "/cbt", label: "CBT / Ujian Online", fitur: "CBT_UJIAN_ONLINE" },
        { href: "/lms", label: "LMS / Kelas Online", fitur: "LMS_KELAS_ONLINE" },
      ],
    },
    {
      judul: "Pengaturan",
      items: [
        { href: "/privasi-data", label: "Privasi & Data" },
        { href: "/audit", label: "Audit Log" },
        { href: "/akun", label: "Akun Saya" },
      ],
    },
  ],
  GURU: [
    {
      judul: "Utama",
      items: [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/kelas-saya", label: "Kelas Saya Hari Ini" },
        { href: "/pengumuman", label: "Pengumuman" },
        { href: "/notifikasi", label: "Notifikasi" },
      ],
    },
    {
      judul: "Mengajar",
      items: [
        { href: "/jadwal", label: "Jadwal Pelajaran" },
        { href: "/absensi/siswa", label: "Absensi Siswa" },
        { href: "/jurnal", label: "Jurnal Mengajar" },
        { href: "/nilai", label: "Penilaian" },
        { href: "/rapor", label: "Rapor" },
        { href: "/cbt", label: "CBT / Ujian Online", fitur: "CBT_UJIAN_ONLINE" },
        { href: "/lms", label: "LMS / Kelas Online", fitur: "LMS_KELAS_ONLINE" },
      ],
    },
    { judul: "Sistem", items: [{ href: "/akun", label: "Akun Saya" }] },
  ],
  TATA_USAHA: [
    {
      judul: "Utama",
      items: [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/pengumuman", label: "Pengumuman" },
        { href: "/kalender", label: "Kalender Akademik" },
      ],
    },
    {
      judul: "Data & Akademik",
      items: [
        { href: "/master/siswa", label: "Siswa" },
        { href: "/master/guru", label: "Guru" },
        { href: "/master/jenjang", label: "Kelas & Rombel" },
        { href: "/absensi/siswa", label: "Absensi Siswa" },
        { href: "/jurnal", label: "Jurnal Mengajar" },
      ],
    },
    {
      judul: "Layanan",
      items: [
        { href: "/ppdb", label: "PPDB" },
        { href: "/berkas", label: "Berkas & Foto", fitur: "UPLOAD_BERKAS" },
        { href: "/perpustakaan", label: "Perpustakaan", fitur: "PERPUSTAKAAN" },
        { href: "/inventaris", label: "Inventaris", fitur: "INVENTARIS" },
        { href: "/persuratan", label: "Persuratan", fitur: "PERSURATAN" },
        {
          href: "/notifikasi-whatsapp",
          label: "Notifikasi WhatsApp",
          fitur: "NOTIFIKASI_WHATSAPP",
        },
      ],
    },
    { judul: "Sistem", items: [{ href: "/akun", label: "Akun Saya" }] },
  ],
  BENDAHARA: [
    {
      judul: "Utama",
      items: [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/pengumuman", label: "Pengumuman" },
        { href: "/notifikasi", label: "Notifikasi" },
      ],
    },
    {
      judul: "Keuangan",
      items: [
        { href: "/keuangan", label: "Keuangan" },
        { href: "/keuangan/pembayaran", label: "Pembayaran SPP" },
        {
          href: "/keuangan/pembayaran-demo",
          label: "Tinjau Pembayaran SPP",
          fitur: "PAYMENT_GATEWAY_SPP",
        },
        { href: "/keuangan/kas", label: "Kas" },
        {
          href: "/notifikasi-whatsapp",
          label: "Notifikasi WhatsApp",
          fitur: "NOTIFIKASI_WHATSAPP",
        },
      ],
    },
    { judul: "Sistem", items: [{ href: "/akun", label: "Akun Saya" }] },
  ],
  PUSTAKAWAN: [
    {
      judul: "Utama",
      items: [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/pengumuman", label: "Pengumuman" },
      ],
    },
    {
      judul: "Layanan",
      items: [
        { href: "/perpustakaan", label: "Perpustakaan", fitur: "PERPUSTAKAAN" },
        { href: "/inventaris", label: "Inventaris", fitur: "INVENTARIS" },
      ],
    },
    { judul: "Sistem", items: [{ href: "/akun", label: "Akun Saya" }] },
  ],
};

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
    const menuRole =
      session.role && session.role in MENU_PER_ROLE
        ? MENU_PER_ROLE[session.role as RoleStaf]
        : [];
    grupMenu = menuRole
      .map((grup) => ({
        judul: grup.judul,
        items: grup.items
          .filter((item) => !item.fitur || fiturAktif.has(item.fitur))
          .map(({ href, label }) => ({ href, label })),
      }))
      .filter((grup) => grup.items.length > 0);
    if (session.isOperator && !session.aksesBantuanId) {
      // Operator yang juga anggota tenant kembali ke konsol platform
      // (Setup Awal & Demo hanya ada di sana, bukan di menu tenant).
      const indeksSistem = grupMenu.findIndex(
        (grup) => grup.judul === "Pengaturan" || grup.judul === "Sistem",
      );
      const tujuan = indeksSistem >= 0 ? indeksSistem : grupMenu.length - 1;
      grupMenu = grupMenu.map((grup, i) =>
        i === tujuan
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
