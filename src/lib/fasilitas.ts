import type {
  JenisSurat,
  KondisiAset,
  Role,
  SifatSurat,
  StatusPeminjamanBuku,
} from "@prisma/client";

// Tahap 6: perpustakaan, inventaris, persuratan.

export const ROLE_LIHAT_FASILITAS: Role[] = [
  "ADMIN_MADRASAH",
  "KEPALA_MADRASAH",
  "TATA_USAHA",
  "PUSTAKAWAN",
];
export const ROLE_TULIS_PERPUSTAKAAN: Role[] = [
  "ADMIN_MADRASAH",
  "PUSTAKAWAN",
  "TATA_USAHA",
];
export const ROLE_TULIS_INVENTARIS_SURAT: Role[] = [
  "ADMIN_MADRASAH",
  "TATA_USAHA",
];

export const DENDA_PER_HARI = 1000;

export const STATUS_PINJAM_BUKU_LABEL: Record<StatusPeminjamanBuku, string> = {
  DIPINJAM: "Dipinjam",
  DIKEMBALIKAN: "Dikembalikan",
  TERLAMBAT: "Terlambat",
};

export const KONDISI_LIST: KondisiAset[] = [
  "BAIK",
  "RUSAK_RINGAN",
  "RUSAK_BERAT",
];
export const KONDISI_LABEL: Record<KondisiAset, string> = {
  BAIK: "Baik",
  RUSAK_RINGAN: "Rusak Ringan",
  RUSAK_BERAT: "Rusak Berat",
};

export const JENIS_SURAT_LIST: JenisSurat[] = ["MASUK", "KELUAR"];
export const JENIS_SURAT_LABEL: Record<JenisSurat, string> = {
  MASUK: "Surat Masuk",
  KELUAR: "Surat Keluar",
};

export const SIFAT_LIST: SifatSurat[] = ["BIASA", "PENTING", "RAHASIA"];
export const SIFAT_LABEL: Record<SifatSurat, string> = {
  BIASA: "Biasa",
  PENTING: "Penting",
  RAHASIA: "Rahasia",
};

/** Status tampil: peminjaman aktif lewat jatuh tempo dianggap terlambat. */
export function statusPinjamBukuTampil(p: {
  status: StatusPeminjamanBuku;
  tanggalJatuhTempo: Date;
  tanggalKembali: Date | null;
}, hariIni: Date): StatusPeminjamanBuku {
  if (p.tanggalKembali) return "DIKEMBALIKAN";
  if (p.tanggalJatuhTempo < hariIni) return "TERLAMBAT";
  return "DIPINJAM";
}

export function hariTerlambat(jatuhTempo: Date, kembali: Date): number {
  const ms = kembali.getTime() - jatuhTempo.getTime();
  return Math.max(0, Math.floor(ms / 86_400_000));
}

export function hitungDenda(jatuhTempo: Date, kembali: Date): number {
  return hariTerlambat(jatuhTempo, kembali) * DENDA_PER_HARI;
}

const BULAN_ROMAWI = [
  "I", "II", "III", "IV", "V", "VI",
  "VII", "VIII", "IX", "X", "XI", "XII",
];

export function nomorSuratKeluar(
  urut: number,
  slugMadrasah: string,
  tanggal: Date,
): string {
  const kode = slugMadrasah.toUpperCase().replace(/[^A-Z0-9]+/g, "-");
  return `${String(urut).padStart(3, "0")}/SK-${kode}/${BULAN_ROMAWI[tanggal.getUTCMonth()]}/${tanggal.getUTCFullYear()}`;
}
