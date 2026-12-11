import type { Hari, JenisAgenda, StatusAbsensi } from "@prisma/client";

export const HARI_LIST: Hari[] = [
  "SENIN",
  "SELASA",
  "RABU",
  "KAMIS",
  "JUMAT",
  "SABTU",
  "AHAD",
];

export const HARI_LABEL: Record<Hari, string> = {
  SENIN: "Senin",
  SELASA: "Selasa",
  RABU: "Rabu",
  KAMIS: "Kamis",
  JUMAT: "Jumat",
  SABTU: "Sabtu",
  AHAD: "Ahad",
};

export const STATUS_ABSENSI_LIST: StatusAbsensi[] = [
  "HADIR",
  "TERLAMBAT",
  "IZIN",
  "SAKIT",
  "ALPA",
];

export const STATUS_ABSENSI_LABEL: Record<StatusAbsensi, string> = {
  HADIR: "Hadir",
  TERLAMBAT: "Terlambat",
  IZIN: "Izin",
  SAKIT: "Sakit",
  ALPA: "Alpa",
};

export const JENIS_AGENDA_LIST: JenisAgenda[] = [
  "AGENDA",
  "PENGUMUMAN",
  "LIBUR",
  "UJIAN",
  "KEGIATAN",
];

export const JENIS_AGENDA_LABEL: Record<JenisAgenda, string> = {
  AGENDA: "Agenda",
  PENGUMUMAN: "Pengumuman",
  LIBUR: "Libur",
  UJIAN: "Ujian",
  KEGIATAN: "Kegiatan",
};

/** 420 -> "07.00" */
export function menitKeJam(menit: number): string {
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  return `${String(j).padStart(2, "0")}.${String(m).padStart(2, "0")}`;
}

/** 420 -> "07:00" untuk nilai input type=time */
export function menitKeInputJam(menit: number): string {
  return menitKeJam(menit).replace(".", ":");
}

/** "07:30" -> 450; null bila tidak valid. */
export function jamKeMenit(jam: string): number | null {
  const cocok = /^(\d{1,2}):(\d{2})$/.exec(jam.trim());
  if (!cocok) return null;
  const j = Number(cocok[1]);
  const m = Number(cocok[2]);
  if (j > 23 || m > 59) return null;
  return j * 60 + m;
}

/** Tanggal hari ini (YYYY-MM-DD) menurut zona Asia/Jakarta. */
export function tanggalHariIni(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Hari enum untuk tanggal YYYY-MM-DD. */
export function hariDariTanggal(tanggal: string): Hari {
  const d = new Date(`${tanggal}T00:00:00Z`);
  const urutan: Hari[] = [
    "AHAD",
    "SENIN",
    "SELASA",
    "RABU",
    "KAMIS",
    "JUMAT",
    "SABTU",
  ];
  return urutan[d.getUTCDay()];
}

/** "2026-12-11" -> Date tengah malam UTC (untuk kolom @db.Date). */
export function parseTanggal(tanggal: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return null;
  const d = new Date(`${tanggal}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatTanggal(tanggal: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(tanggal);
}

export function tanggalKeInput(tanggal: Date): string {
  return tanggal.toISOString().slice(0, 10);
}
