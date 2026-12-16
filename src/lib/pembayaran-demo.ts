import type {
  MetodePengajuanPembayaran,
  MetodePembayaran,
  Role,
  StatusPengajuanPembayaran,
} from "@prisma/client";

// Payment SPP DEMO/manual — aturan murni (tanpa database).
// Ini BUKAN payment gateway: tidak ada API, tidak ada uang sungguhan
// yang berpindah lewat aplikasi. Wali/siswa mengajukan pembayaran
// yang dilakukan di luar aplikasi (transfer manual) atau simulasi
// QRIS/VA demo berlabel DEMO, lalu Bendahara/Admin/Kepala menyetujui
// atau menolak dari tabel per kelas. Persetujuan membuat Pembayaran
// sah + kwitansi + kas (src/lib/pengajuan-pembayaran.ts).

export const METODE_PENGAJUAN_LIST: MetodePengajuanPembayaran[] = [
  "TRANSFER_MANUAL",
  "QRIS_DEMO",
  "VA_DEMO",
];

export const METODE_PENGAJUAN_LABEL: Record<MetodePengajuanPembayaran, string> =
  {
    TRANSFER_MANUAL: "Transfer Manual",
    QRIS_DEMO: "QRIS Demo (simulasi)",
    VA_DEMO: "VA Demo (simulasi)",
  };

export const STATUS_PENGAJUAN_LIST: StatusPengajuanPembayaran[] = [
  "MENUNGGU",
  "DISETUJUI",
  "DITOLAK",
];

export const STATUS_PENGAJUAN_LABEL: Record<StatusPengajuanPembayaran, string> =
  {
    MENUNGGU: "Menunggu Persetujuan",
    DISETUJUI: "Disetujui",
    DITOLAK: "Ditolak",
  };

/** Role yang meninjau (menyetujui/menolak) pengajuan pembayaran. */
export const ROLE_TINJAU_PEMBAYARAN: Role[] = [
  "BENDAHARA",
  "ADMIN_MADRASAH",
  "KEPALA_MADRASAH",
];

/** Metode Pembayaran sah yang dicatat saat pengajuan disetujui. */
export function metodePembayaranSah(
  metode: MetodePengajuanPembayaran,
): MetodePembayaran {
  switch (metode) {
    case "QRIS_DEMO":
      return "QRIS";
    case "VA_DEMO":
    case "TRANSFER_MANUAL":
      return "TRANSFER";
  }
}

export function metodeDemo(metode: MetodePengajuanPembayaran): boolean {
  return metode === "QRIS_DEMO" || metode === "VA_DEMO";
}

/**
 * Kode simulasi QRIS/VA demo. Selalu berlabel DEMO dan tidak dapat
 * dipakai membayar di mana pun; hanya untuk memperagakan alur.
 * `acak` adalah teks acak dari pemanggil (server) agar fungsi murni.
 */
export function buatKodeDemo(
  metode: MetodePengajuanPembayaran,
  acak: string,
): string | null {
  const bersih = acak.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  if (metode === "QRIS_DEMO") {
    return `QRIS-DEMO-${bersih.slice(0, 10).padEnd(10, "0")}`;
  }
  if (metode === "VA_DEMO") {
    const digit = bersih.replace(/\D/g, "").padEnd(12, "0").slice(0, 12);
    return `VA-DEMO-8808${digit}`;
  }
  return null;
}

/** Validasi nominal pengajuan terhadap sisa tagihan. */
export function validasiNominalPengajuan(
  nominal: number,
  sisa: number,
): { ok: boolean; pesan?: string } {
  if (!Number.isInteger(nominal) || nominal <= 0) {
    return { ok: false, pesan: "Nominal pembayaran harus lebih dari 0." };
  }
  if (sisa <= 0) {
    return { ok: false, pesan: "Tagihan ini sudah lunas." };
  }
  if (nominal > sisa) {
    return {
      ok: false,
      pesan: `Nominal melebihi sisa tagihan (${sisa.toLocaleString("id-ID")}). Kurangi nominalnya.`,
    };
  }
  return { ok: true };
}

/**
 * Transisi status pengajuan: hanya MENUNGGU yang dapat ditinjau.
 * Pengajuan yang sudah disetujui/ditolak tidak dapat ditinjau ulang
 * (pencegah dobel setujui di lapis aturan; lapis database memakai
 * klaim updateMany berstatus MENUNGGU di dalam transaksi).
 */
export function transisiPengajuan(
  status: StatusPengajuanPembayaran,
  aksi: "SETUJUI" | "TOLAK",
): StatusPengajuanPembayaran | null {
  if (status !== "MENUNGGU") return null;
  return aksi === "SETUJUI" ? "DISETUJUI" : "DITOLAK";
}
