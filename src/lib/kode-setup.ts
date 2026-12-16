import { createHash, randomBytes } from "node:crypto";

/** Umur kode bootstrap setup awal: 15 menit, sekali pakai. */
export const KODE_SETUP_MENIT = 15;

const ALFABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32

/**
 * Kode baru dibuat pendek dan mudah disalin antar domain: 32 karakter
 * Crockford base32 (160 bit) berkelompok empat, misalnya
 * setup-ABCD-EFGH-... . Format lama base64url 43 karakter mudah rusak
 * saat disalin dari tampilan yang membungkus baris (spasi/baris baru
 * ikut terbawa) sehingga hash verifikasi tidak cocok.
 */
export function buatKodeSetupMentah(): string {
  const byte = randomBytes(20);
  let bit = 0;
  let nilai = 0;
  let hasil = "";
  for (const b of byte) {
    nilai = (nilai << 8) | b;
    bit += 8;
    while (bit >= 5) {
      bit -= 5;
      hasil += ALFABET[(nilai >>> bit) & 31];
    }
  }
  const kelompok = hasil.match(/.{1,4}/g) ?? [];
  return `setup-${kelompok.join("-")}`;
}

/**
 * Normalisasi kode yang dimasukkan pengguna sebelum di-hash:
 * - spasi, baris baru, dan karakter lebar-nol dibuang (salinan dari
 *   tampilan break-all sering membawanya);
 * - kode format baru tidak peka huruf besar/kecil dan tanda hubung
 *   pengelompok boleh hilang; huruf mirip angka dipetakan (O→0, I/L→1);
 * - kode format lama (base64url, peka huruf) dipertahankan apa adanya
 *   selain pembuangan spasi, agar kode yang sudah terbit tetap sah.
 */
export function normalisasiKodeSetup(kode: string): string {
  const bersih = kode.replace(/[\s\u200B-\u200D\uFEFF]+/g, "");
  const tanpaAwalan = bersih.replace(/^setup-?/i, "");
  const kandidat = tanpaAwalan
    .replace(/-/g, "")
    .toUpperCase()
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (/^[0-9A-HJKMNP-TV-Z]{32}$/.test(kandidat)) {
    return `setup-${kandidat}`;
  }
  return bersih.replace(/^setup(?=[^-])/i, "setup-");
}

export function hashKodeSetup(kode: string): string {
  return createHash("sha256")
    .update(normalisasiKodeSetup(kode))
    .digest("hex");
}

export interface BarisKodeSetup {
  dipakaiAt: Date | null;
  berakhirAt: Date;
  dibuatOleh: { isAktif: boolean; deletedAt: Date | null };
}

/** Kode sah hanya bila belum dipakai, belum kedaluwarsa, pembuat aktif. */
export function kodeSetupMasihBerlaku(
  baris: BarisKodeSetup | null,
  sekarang: Date = new Date(),
): boolean {
  return Boolean(
    baris &&
      !baris.dipakaiAt &&
      baris.berakhirAt > sekarang &&
      baris.dibuatOleh.isAktif &&
      !baris.dibuatOleh.deletedAt,
  );
}
