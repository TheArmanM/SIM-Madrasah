import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

// Katalog fitur: fitur inti sama untuk semua madrasah. Fitur tambahan
// berbayar diaktifkan per tenant lewat entitlement MadrasahFitur.
// Satu codebase untuk semua pelanggan — tidak ada fork per madrasah.

export const FITUR_INTI = [
  "PPDB",
  "Data siswa & guru",
  "Absensi & jadwal",
  "Keuangan/SPP",
  "Nilai & rapor",
  "Portal siswa & wali",
] as const;

export interface FiturTambahan {
  kode: string;
  nama: string;
  deskripsi: string;
  /** Modulnya sudah dapat dipakai; false = fondasi entitlement saja. */
  tersedia: boolean;
  href?: string;
}

export const KATALOG_FITUR_TAMBAHAN: FiturTambahan[] = [
  {
    kode: "PERPUSTAKAAN",
    nama: "Perpustakaan",
    deskripsi: "Katalog buku, peminjaman, pengembalian, dan denda.",
    tersedia: true,
    href: "/perpustakaan",
  },
  {
    kode: "INVENTARIS",
    nama: "Inventaris",
    deskripsi: "Aset madrasah dan peminjaman barang.",
    tersedia: true,
    href: "/inventaris",
  },
  {
    kode: "PERSURATAN",
    nama: "Persuratan",
    deskripsi: "Surat masuk/keluar bernomor otomatis.",
    tersedia: true,
    href: "/persuratan",
  },
  {
    kode: "LANDING_PAGE_MADRASAH",
    nama: "Landing Page Madrasah",
    deskripsi:
      "Halaman publik profil madrasah di /madrasah/<slug> dengan tombol PPDB (Admin edit + ajukan, Kepala setujui). Subdomain wildcard belum aktif.",
    tersedia: true,
    href: "/landing",
  },
  {
    kode: "DOMAIN_KHUSUS",
    nama: "Domain Khusus (Fondasi)",
    deskripsi:
      "Pengajuan domain milik madrasah sendiri (mis. .sch.id) dengan bukti kepemilikan DNS TXT dan verifikasi operator. Fondasi: domain baru melayani pengunjung setelah custom domain ditambahkan manual di Vercel dan routing host diaktifkan operator.",
    tersedia: true,
    href: "/domain-khusus",
  },
  {
    kode: "UPLOAD_BERKAS",
    nama: "Upload Berkas & Foto",
    deskripsi:
      "Unggah berkas PPDB, foto, dan arsip surat. Penyimpanan database terbatas: maks 2 MiB per berkas, kuota 50 MiB per madrasah.",
    tersedia: true,
    href: "/berkas",
  },
  {
    kode: "NOTIFIKASI_WHATSAPP",
    nama: "Notifikasi WhatsApp",
    deskripsi:
      "Antrean pesan WhatsApp tanpa API: petugas mengirim lewat tautan wa.me lalu menandai terkirim/gagal manual.",
    tersedia: true,
    href: "/notifikasi-whatsapp",
  },
  {
    kode: "CBT_UJIAN_ONLINE",
    nama: "CBT / Ujian Online",
    deskripsi: "Bank soal pilihan ganda dan esai, ujian terjadwal bertoken, acak soal/opsi, autosave, nilai PG otomatis, dan rekap hasil.",
    tersedia: true,
    href: "/cbt",
  },
  {
    kode: "LMS_KELAS_ONLINE",
    nama: "LMS / Kelas Online",
    deskripsi: "Kelas online per mapel/rombel: materi, tugas, pengumpulan, penilaian/feedback guru, dan pengumuman kelas.",
    tersedia: true,
    href: "/lms",
  },
  {
    kode: "PAYMENT_GATEWAY_SPP",
    nama: "Payment Gateway SPP (Demo/Manual)",
    deskripsi:
      "Pengajuan pembayaran SPP demo/manual dari portal wali (transfer manual, QRIS/VA demo) dengan persetujuan bendahara per kelas. Bukan gateway sungguhan.",
    tersedia: true,
    href: "/keuangan/pembayaran-demo",
  },
];

export function fiturDariKode(kode: string): FiturTambahan | undefined {
  return KATALOG_FITUR_TAMBAHAN.find((f) => f.kode === kode);
}

export async function fiturAktifTenant(
  madrasahId: string,
): Promise<Set<string>> {
  const rows = await prisma.madrasahFitur.findMany({
    where: { madrasahId, isAktif: true },
    select: { kode: true },
  });
  return new Set(rows.map((r) => r.kode));
}

export async function tenantPunyaFitur(
  madrasahId: string,
  kode: string,
): Promise<boolean> {
  const row = await prisma.madrasahFitur.findUnique({
    where: { madrasahId_kode: { madrasahId, kode } },
    select: { isAktif: true },
  });
  return Boolean(row?.isAktif);
}

/** Tolak akses modul tambahan yang entitlement-nya tidak aktif. */
export async function requireFitur(
  madrasahId: string,
  kode: string,
): Promise<void> {
  if (!(await tenantPunyaFitur(madrasahId, kode))) {
    redirect(
      "/dashboard?error=" +
        encodeURIComponent(
          `Fitur tambahan ${fiturDariKode(kode)?.nama ?? kode} belum aktif untuk madrasah ini. Hubungi operator platform untuk mengaktifkannya.`,
        ),
    );
  }
}
