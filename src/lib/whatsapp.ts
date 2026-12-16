import type {
  JenisNotifikasiWhatsApp,
  Role,
  StatusAntreanWhatsApp,
} from "@prisma/client";

// Add-on Notifikasi WhatsApp TANPA API Meta dan TANPA gateway tidak
// resmi. Alur tahap ini sepenuhnya manual dan sah:
// 1. Sistem membuat antrean berisi snapshot pesan + nomor ternormalisasi.
// 2. Petugas menekan "Kirim via WhatsApp" yang membuka tautan wa.me
//    resmi WhatsApp dengan teks sudah terisi di perangkat petugas.
// 3. Petugas menandai antrean terkirim/gagal secara manual.
// File ini berisi aturan murni (tanpa database) agar dapat diuji unit;
// pembuatan antrean ada di src/lib/antrean-whatsapp.ts.

export const JENIS_WA_LIST: JenisNotifikasiWhatsApp[] = [
  "TAGIHAN_SPP",
  "PEMBAYARAN_DITERIMA",
  "PENGUMUMAN",
  "PPDB_DITERIMA",
  "ABSENSI_ALPA",
];

export const JENIS_WA_LABEL: Record<JenisNotifikasiWhatsApp, string> = {
  TAGIHAN_SPP: "Pengingat Tagihan SPP",
  PEMBAYARAN_DITERIMA: "Pembayaran Diterima",
  PENGUMUMAN: "Pengumuman",
  PPDB_DITERIMA: "PPDB Diterima",
  ABSENSI_ALPA: "Absensi Alpa",
};

export const STATUS_ANTREAN_WA_LIST: StatusAntreanWhatsApp[] = [
  "MENUNGGU",
  "TERKIRIM",
  "GAGAL",
];

export const STATUS_ANTREAN_WA_LABEL: Record<StatusAntreanWhatsApp, string> = {
  MENUNGGU: "Menunggu",
  TERKIRIM: "Terkirim",
  GAGAL: "Gagal",
};

/** Role staf yang mengelola antrean WhatsApp tenant. */
export const ROLE_KELOLA_WHATSAPP: Role[] = [
  "ADMIN_MADRASAH",
  "KEPALA_MADRASAH",
  "TATA_USAHA",
  "BENDAHARA",
];

/**
 * Normalisasi nomor Indonesia ke format internasional tanpa "+"
 * (628...). Menerima 08..., +62 8..., 628..., 8... (tanpa awalan),
 * dengan spasi/tanda hubung/titik/kurung. Mengembalikan null bila
 * bukan nomor seluler Indonesia yang masuk akal (awalan 628 dan
 * total 10–15 digit).
 */
export function normalisasiNomorWhatsApp(
  mentah: string | null | undefined,
): string | null {
  if (!mentah) return null;
  let digit = mentah.replace(/\D/g, "");
  if (!digit) return null;
  if (digit.startsWith("0062")) digit = digit.slice(2);
  if (digit.startsWith("0")) digit = `62${digit.slice(1)}`;
  else if (digit.startsWith("8")) digit = `62${digit}`;
  if (!/^628\d{7,12}$/.test(digit)) return null;
  return digit;
}

export function nomorWhatsAppValid(
  mentah: string | null | undefined,
): boolean {
  return normalisasiNomorWhatsApp(mentah) !== null;
}

/** 6281200000000 -> 0812-0000-0000 untuk ditampilkan ke petugas. */
export function tampilNomorWhatsApp(nomorTernormalisasi: string): string {
  const lokal = nomorTernormalisasi.startsWith("62")
    ? `0${nomorTernormalisasi.slice(2)}`
    : nomorTernormalisasi;
  return lokal.replace(/(\d{4})(?=\d)/g, "$1-");
}

/**
 * Tautan resmi wa.me dengan teks terisi. Nomor wajib sudah
 * ternormalisasi; teks di-encode penuh agar baris baru dan karakter
 * khusus aman.
 */
export function tautanWaMe(nomorTernormalisasi: string, isiPesan: string): string {
  return `https://wa.me/${nomorTernormalisasi}?text=${encodeURIComponent(isiPesan)}`;
}

// --- Template pesan ---

/**
 * Placeholder aman yang boleh dipakai template. Di luar daftar ini
 * ditolak saat admin menyimpan template, dan dibuang saat render,
 * agar template tidak dapat menyisipkan data sembarangan.
 */
export const PLACEHOLDER_WA = [
  "nama",
  "namaSiswa",
  "namaMadrasah",
  "kelas",
  "tagihan",
  "periode",
  "nominal",
  "sisa",
  "jatuhTempo",
  "jumlah",
  "kwitansi",
  "judulPengumuman",
  "isiPengumuman",
  "nomorPendaftaran",
  "tanggal",
] as const;

export type PlaceholderWhatsApp = (typeof PLACEHOLDER_WA)[number];

export const TEMPLATE_WA_BAWAAN: Record<JenisNotifikasiWhatsApp, string> = {
  TAGIHAN_SPP:
    "Assalamu'alaikum Bapak/Ibu {nama}. Kami dari {namaMadrasah} mengingatkan tagihan {tagihan} periode {periode} untuk {namaSiswa} ({kelas}) sebesar {nominal}, sisa yang belum terbayar {sisa}, jatuh tempo {jatuhTempo}. Mohon berkenan melunasinya. Terima kasih.",
  PEMBAYARAN_DITERIMA:
    "Assalamu'alaikum Bapak/Ibu {nama}. Pembayaran {tagihan} periode {periode} untuk {namaSiswa} ({kelas}) sebesar {jumlah} telah kami terima di {namaMadrasah} (kwitansi {kwitansi}). Sisa tagihan {sisa}. Terima kasih.",
  PENGUMUMAN:
    "Assalamu'alaikum Bapak/Ibu {nama}. Pengumuman dari {namaMadrasah}: {judulPengumuman}. {isiPengumuman}",
  PPDB_DITERIMA:
    "Assalamu'alaikum Bapak/Ibu {nama}. Alhamdulillah, {namaSiswa} dinyatakan DITERIMA di {namaMadrasah} melalui PPDB dengan nomor pendaftaran {nomorPendaftaran}. Mohon hubungi madrasah untuk daftar ulang dan penempatan kelas. Terima kasih.",
  ABSENSI_ALPA:
    "Assalamu'alaikum Bapak/Ibu {nama}. Kami dari {namaMadrasah} mengabarkan {namaSiswa} ({kelas}) tercatat ALPA (tanpa keterangan) pada {tanggal}. Mohon konfirmasi ke wali kelas. Terima kasih.",
};

export const PANJANG_MAKS_TEMPLATE_WA = 1500;

/** Placeholder tidak dikenal di dalam template (untuk validasi simpan). */
export function placeholderTidakDikenal(isi: string): string[] {
  const dikenal = new Set<string>(PLACEHOLDER_WA);
  const hasil: string[] = [];
  for (const cocok of isi.matchAll(/\{([^{}]+)\}/g)) {
    const nama = cocok[1].trim();
    if (!dikenal.has(nama) && !hasil.includes(nama)) hasil.push(nama);
  }
  return hasil;
}

export function validasiTemplateWhatsApp(isi: string): {
  ok: boolean;
  pesan?: string;
} {
  const teks = isi.trim();
  if (!teks) return { ok: false, pesan: "Isi template wajib diisi." };
  if (teks.length > PANJANG_MAKS_TEMPLATE_WA) {
    return {
      ok: false,
      pesan: `Template melebihi ${PANJANG_MAKS_TEMPLATE_WA} karakter.`,
    };
  }
  const asing = placeholderTidakDikenal(teks);
  if (asing.length > 0) {
    return {
      ok: false,
      pesan: `Placeholder tidak dikenal: ${asing.map((a) => `{${a}}`).join(", ")}. Gunakan placeholder dari daftar yang tersedia.`,
    };
  }
  return { ok: true };
}

/**
 * Render template dengan nilai placeholder. Nilai kosong tampil "-";
 * placeholder asing dibuang (pertahanan lapis kedua setelah validasi
 * simpan). Hasil dibatasi agar tautan wa.me tidak kepanjangan.
 */
export function renderTemplateWhatsApp(
  template: string,
  nilai: Partial<Record<PlaceholderWhatsApp, string | null | undefined>>,
): string {
  const dikenal = new Set<string>(PLACEHOLDER_WA);
  const hasil = template.replace(/\{([^{}]+)\}/g, (_utuh, namaMentah: string) => {
    const nama = namaMentah.trim();
    if (!dikenal.has(nama)) return "";
    const v = nilai[nama as PlaceholderWhatsApp];
    return v && v.trim() ? v.trim() : "-";
  });
  return hasil.replace(/[ \t]{2,}/g, " ").trim().slice(0, 2000);
}

// --- Adapter pengiriman ---
//
// Tahap ini: adapter manual wa.me (petugas mengirim dari perangkatnya
// sendiri, status ditandai manual). Jalur WhatsApp Business API resmi
// nanti: implementasikan interface yang sama dengan pengiriman otomatis
// memakai template yang terdaftar di Meta, kredensial disimpan aman
// (bukan di kode/repository), dan webhook status memperbarui antrean
// MENUNGGU -> TERKIRIM/GAGAL. Model antrean tidak berubah; yang
// berubah hanya adapter dan penandaan statusnya. Gateway tidak resmi
// (otomasi WhatsApp Web dsb.) tidak dipakai.

export interface AntreanUntukKirim {
  nomorWhatsApp: string;
  isiPesan: string;
}

export interface PengirimWhatsApp {
  readonly mode: string;
  /** Tautan yang dibuka petugas untuk mengirim (mode manual). */
  tautanKirim(antrean: AntreanUntukKirim): string;
}

class PengirimWaMeManual implements PengirimWhatsApp {
  readonly mode = "wa.me-manual";
  tautanKirim(antrean: AntreanUntukKirim): string {
    return tautanWaMe(antrean.nomorWhatsApp, antrean.isiPesan);
  }
}

export const pengirimWhatsApp: PengirimWhatsApp = new PengirimWaMeManual();
