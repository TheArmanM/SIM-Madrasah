import type { StatusPendaftarPPDB } from "@prisma/client";

export const STATUS_PENDAFTAR_LIST: StatusPendaftarPPDB[] = [
  "TERDAFTAR",
  "VERIFIKASI",
  "DITERIMA",
  "CADANGAN",
  "DAFTAR_ULANG",
  "DITOLAK",
];

export const STATUS_PENDAFTAR_LABEL: Record<StatusPendaftarPPDB, string> = {
  TERDAFTAR: "Terdaftar",
  VERIFIKASI: "Verifikasi Berkas",
  DITERIMA: "Diterima",
  DITOLAK: "Ditolak",
  CADANGAN: "Cadangan",
  DAFTAR_ULANG: "Daftar Ulang",
};

/** Status yang mengisi kuota gelombang. */
export const STATUS_PENGISI_KUOTA: StatusPendaftarPPDB[] = [
  "DITERIMA",
  "DAFTAR_ULANG",
];
