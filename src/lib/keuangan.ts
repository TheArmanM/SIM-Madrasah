import type {
  JenisKas,
  MetodePembayaran,
  PeriodeTagihan,
  Role,
  StatusTagihan,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Tahap 5: keuangan/SPP. Semua uang Int rupiah penuh.

export const ROLE_LIHAT_KEUANGAN: Role[] = [
  "ADMIN_MADRASAH",
  "KEPALA_MADRASAH",
  "TATA_USAHA",
  "BENDAHARA",
];
export const ROLE_TULIS_KEUANGAN: Role[] = ["ADMIN_MADRASAH", "BENDAHARA"];

export const PERIODE_LIST: PeriodeTagihan[] = [
  "BULANAN",
  "SEMESTER",
  "TAHUNAN",
  "SEKALI",
];
export const PERIODE_LABEL: Record<PeriodeTagihan, string> = {
  BULANAN: "Bulanan",
  SEMESTER: "Semester",
  TAHUNAN: "Tahunan",
  SEKALI: "Sekali Bayar",
};

export const STATUS_TAGIHAN_LIST: StatusTagihan[] = [
  "BELUM_LUNAS",
  "SEBAGIAN",
  "LUNAS",
  "BATAL",
];
export const STATUS_TAGIHAN_LABEL: Record<StatusTagihan, string> = {
  BELUM_LUNAS: "Belum Lunas",
  SEBAGIAN: "Sebagian",
  LUNAS: "Lunas",
  BATAL: "Batal",
};

export const METODE_LIST: MetodePembayaran[] = [
  "TUNAI",
  "TRANSFER",
  "QRIS",
  "LAINNYA",
];
export const METODE_LABEL: Record<MetodePembayaran, string> = {
  TUNAI: "Tunai",
  TRANSFER: "Transfer",
  QRIS: "QRIS",
  LAINNYA: "Lainnya",
};

export const JENIS_KAS_LABEL: Record<JenisKas, string> = {
  MASUK: "Masuk",
  KELUAR: "Keluar",
};

export function formatRupiah(nilai: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nilai);
}

/** Total pembayaran sah (tidak void). */
export function totalTerbayar(
  pembayaran: { jumlah: number; voidedAt: Date | null }[],
): number {
  return pembayaran
    .filter((p) => !p.voidedAt)
    .reduce((total, p) => total + p.jumlah, 0);
}

export function sisaTagihan(tagihan: {
  nominal: number;
  diskon: number;
  pembayaran: { jumlah: number; voidedAt: Date | null }[];
}): number {
  return Math.max(
    0,
    tagihan.nominal - tagihan.diskon - totalTerbayar(tagihan.pembayaran),
  );
}

export function tentukanStatus(
  nominal: number,
  diskon: number,
  terbayar: number,
): StatusTagihan {
  const kewajiban = nominal - diskon;
  if (kewajiban <= 0 || terbayar >= kewajiban) return "LUNAS";
  return terbayar > 0 ? "SEBAGIAN" : "BELUM_LUNAS";
}

/** Nomor kwitansi berikutnya: KWT-<tahun>-<urut 4 digit> per madrasah. */
export async function nomorKwitansiBerikutnya(
  madrasahId: string,
  tahun: number,
): Promise<string> {
  const awalan = `KWT-${tahun}-`;
  const terakhir = await prisma.pembayaran.findFirst({
    where: { madrasahId, nomorKwitansi: { startsWith: awalan } },
    orderBy: { nomorKwitansi: "desc" },
    select: { nomorKwitansi: true },
  });
  const urut = terakhir
    ? Number(terakhir.nomorKwitansi.slice(awalan.length)) + 1
    : 1;
  return `${awalan}${String(urut).padStart(4, "0")}`;
}

const SATUAN = [
  "",
  "satu",
  "dua",
  "tiga",
  "empat",
  "lima",
  "enam",
  "tujuh",
  "delapan",
  "sembilan",
  "sepuluh",
  "sebelas",
];

function terbilangKecil(n: number): string {
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${SATUAN[n - 10]} belas`;
  if (n < 100) {
    return `${SATUAN[Math.floor(n / 10)]} puluh ${SATUAN[n % 10]}`.trim();
  }
  if (n < 200) return `seratus ${terbilangKecil(n - 100)}`.trim();
  if (n < 1000) {
    return `${SATUAN[Math.floor(n / 100)]} ratus ${terbilangKecil(n % 100)}`.trim();
  }
  if (n < 2000) return `seribu ${terbilangKecil(n - 1000)}`.trim();
  if (n < 1_000_000) {
    return `${terbilangKecil(Math.floor(n / 1000))} ribu ${terbilangKecil(n % 1000)}`.trim();
  }
  if (n < 1_000_000_000) {
    return `${terbilangKecil(Math.floor(n / 1_000_000))} juta ${terbilangKecil(n % 1_000_000)}`.trim();
  }
  return `${terbilangKecil(Math.floor(n / 1_000_000_000))} miliar ${terbilangKecil(n % 1_000_000_000)}`.trim();
}

/** 150000 -> "Seratus lima puluh ribu rupiah" */
export function terbilangRupiah(n: number): string {
  if (n === 0) return "Nol rupiah";
  const kata = terbilangKecil(Math.abs(n)).replace(/\s+/g, " ").trim();
  return `${kata.charAt(0).toUpperCase()}${kata.slice(1)} rupiah`;
}
