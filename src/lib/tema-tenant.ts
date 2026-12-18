import type { Role } from "@prisma/client";
import { JENJANG_MADRASAH, JENJANG_UMUM } from "@/lib/jenjang";
import type { HostBrand } from "@/lib/host-brand";

export type TemaTenant = "sekolah" | "madrasah";

const KODE_UMUM = new Set<string>(JENJANG_UMUM.map((j) => j.kode));
const KODE_MADRASAH = new Set<string>(JENJANG_MADRASAH.map((j) => j.kode));

/**
 * Tema halaman role ditentukan jenjang aktif tenant:
 * - hanya madrasah (RA/MI/MTs/MA/MAK) -> emerald-emas (brand tetap SIM Sekolah)
 * - hanya umum (SD/SMP/SMA/SMK) atau campuran -> biru SIM Sekolah
 * - belum ada jenjang aktif -> ikuti host (simsekolahku = sekolah)
 */
export function temaDariJenjang(
  kodeAktif: readonly string[],
  hostBrand: HostBrand = "sekolah",
): TemaTenant {
  const adaUmum = kodeAktif.some((k) => KODE_UMUM.has(k));
  const adaMadrasah = kodeAktif.some((k) => KODE_MADRASAH.has(k));
  if (adaMadrasah && !adaUmum) return "madrasah";
  if (adaUmum) return "sekolah";
  return hostBrand;
}

/** Satuan tenant untuk teks permukaan utama. */
export function satuanTenant(
  kodeAktif: readonly string[],
  hostBrand: HostBrand = "sekolah",
): string {
  const adaUmum = kodeAktif.some((k) => KODE_UMUM.has(k));
  const adaMadrasah = kodeAktif.some((k) => KODE_MADRASAH.has(k));
  if (adaUmum && adaMadrasah) return "sekolah/madrasah";
  if (adaMadrasah) return "madrasah";
  if (adaUmum) return "sekolah";
  return hostBrand === "madrasah" ? "madrasah" : "sekolah";
}

/** Brand tunggal SIM Sekolah; tema tenant hanya mengubah warna/istilah. */
export function brandTema(tema: TemaTenant): string {
  void tema;
  return "SIM Sekolah";
}

/** Label role menyesuaikan tema tenant (Kepala Sekolah vs Kepala Madrasah). */
export function labelRoleTema(role: Role, tema: TemaTenant): string {
  switch (role) {
    case "ADMIN_MADRASAH":
      return tema === "madrasah" ? "Admin Madrasah" : "Admin Sekolah";
    case "KEPALA_MADRASAH":
      return tema === "madrasah" ? "Kepala Madrasah" : "Kepala Sekolah";
    case "GURU":
      return "Guru";
    case "TATA_USAHA":
      return "Tata Usaha";
    case "BENDAHARA":
      return "Bendahara";
    case "PUSTAKAWAN":
      return "Pustakawan";
    case "SISWA":
      return "Siswa";
    case "WALI_MURID":
      return "Wali Murid";
  }
}
