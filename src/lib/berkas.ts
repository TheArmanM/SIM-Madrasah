import type {
  KategoriBerkas,
  Role,
  VisibilitasBerkas,
} from "@prisma/client";

// Add-on Upload Berkas & Foto — aturan murni (tanpa database) agar dapat
// diuji unit. Penyimpanan mode database terbatas: isi biner disimpan
// terpisah di tabel BerkasIsi, bukan base64 di metadata, dengan batas
// ketat di bawah ini. Bila tenant tumbuh, jalur naik kelasnya adalah
// adapter object storage (S3/R2/Vercel Blob) di storage-berkas.ts;
// model metadata dan aturan akses di sini tidak berubah.

/** Maksimum ukuran satu berkas: 2 MiB. */
export const UKURAN_MAKS_BERKAS = 2 * 1024 * 1024;
/** Kuota total berkas aktif per tenant pada mode database: 50 MiB. */
export const KUOTA_BERKAS_TENANT = 50 * 1024 * 1024;
/** Maksimum jumlah berkas aktif per tenant pada mode database. */
export const JUMLAH_MAKS_BERKAS_TENANT = 300;

export const KATEGORI_BERKAS_LIST: KategoriBerkas[] = [
  "PPDB",
  "FOTO_SISWA",
  "FOTO_GURU",
  "ARSIP_SURAT",
  "LOGO",
  "HERO",
  "GALERI",
  "BUKTI_BAYAR",
  "MATERI_LMS",
  "TUGAS_LMS",
];

export const KATEGORI_BERKAS_LABEL: Record<KategoriBerkas, string> = {
  PPDB: "Berkas PPDB",
  FOTO_SISWA: "Foto Siswa",
  FOTO_GURU: "Foto Guru",
  ARSIP_SURAT: "Arsip Surat",
  LOGO: "Logo Madrasah",
  HERO: "Foto Hero Landing",
  GALERI: "Galeri Landing",
  BUKTI_BAYAR: "Bukti Bayar",
  MATERI_LMS: "Materi LMS",
  TUGAS_LMS: "Tugas LMS",
};

/** Kategori yang boleh ditandai publik (aset landing page saja). */
export const KATEGORI_BOLEH_PUBLIK: KategoriBerkas[] = [
  "LOGO",
  "HERO",
  "GALERI",
];

/** Kategori yang hanya menerima gambar (tanpa PDF). */
export const KATEGORI_HANYA_GAMBAR: KategoriBerkas[] = [
  "FOTO_SISWA",
  "FOTO_GURU",
  "LOGO",
  "HERO",
  "GALERI",
];

export interface TipeBerkasDiizinkan {
  mimeType: string;
  ekstensi: string;
  label: string;
}

export const TIPE_BERKAS_DIIZINKAN: TipeBerkasDiizinkan[] = [
  { mimeType: "image/jpeg", ekstensi: "jpg", label: "JPEG" },
  { mimeType: "image/png", ekstensi: "png", label: "PNG" },
  { mimeType: "image/webp", ekstensi: "webp", label: "WebP" },
  { mimeType: "application/pdf", ekstensi: "pdf", label: "PDF" },
];

export const ACCEPT_BERKAS = TIPE_BERKAS_DIIZINKAN.map(
  (t) => t.mimeType,
).join(",");
export const ACCEPT_GAMBAR = TIPE_BERKAS_DIIZINKAN.filter((t) =>
  t.mimeType.startsWith("image/"),
)
  .map((t) => t.mimeType)
  .join(",");

/**
 * Deteksi tipe berkas dari magic bytes, bukan dari klaim browser.
 * Mengembalikan null bila isi tidak cocok dengan tipe yang diizinkan
 * (mis. berkas .exe yang diganti nama menjadi .jpg).
 */
export function deteksiTipeBerkas(
  data: Uint8Array,
): TipeBerkasDiizinkan | null {
  const cocok = (mimeType: string) =>
    TIPE_BERKAS_DIIZINKAN.find((t) => t.mimeType === mimeType) ?? null;
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return cocok("image/jpeg");
  }
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47 &&
    data[4] === 0x0d &&
    data[5] === 0x0a &&
    data[6] === 0x1a &&
    data[7] === 0x0a
  ) {
    return cocok("image/png");
  }
  if (
    data.length >= 12 &&
    String.fromCharCode(...data.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...data.slice(8, 12)) === "WEBP"
  ) {
    return cocok("image/webp");
  }
  if (
    data.length >= 5 &&
    String.fromCharCode(...data.slice(0, 5)) === "%PDF-"
  ) {
    return cocok("application/pdf");
  }
  return null;
}

export interface HasilValidasiBerkas {
  ok: boolean;
  pesan?: string;
  tipe?: TipeBerkasDiizinkan;
}

/** Validasi ukuran, tipe terdeteksi, dan kesesuaian kategori. */
export function validasiBerkas(params: {
  kategori: KategoriBerkas;
  ukuranBytes: number;
  mimeKlaim: string;
  data: Uint8Array;
}): HasilValidasiBerkas {
  if (params.ukuranBytes <= 0 || params.data.length === 0) {
    return { ok: false, pesan: "Berkas kosong. Pilih berkas yang valid." };
  }
  if (params.ukuranBytes > UKURAN_MAKS_BERKAS) {
    return {
      ok: false,
      pesan: `Ukuran berkas melebihi batas ${formatUkuran(UKURAN_MAKS_BERKAS)} per berkas. Kompres atau perkecil berkas lalu coba lagi.`,
    };
  }
  const tipe = deteksiTipeBerkas(params.data);
  if (!tipe) {
    return {
      ok: false,
      pesan:
        "Isi berkas tidak dikenali sebagai JPEG, PNG, WebP, atau PDF. Berkas ditolak demi keamanan.",
    };
  }
  // Klaim MIME dari browser harus sama dengan isi sebenarnya. Pengecualian:
  // sebagian browser mengirim application/octet-stream untuk WebP/PDF.
  const klaim = params.mimeKlaim.trim().toLowerCase();
  if (
    klaim &&
    klaim !== "application/octet-stream" &&
    klaim !== tipe.mimeType
  ) {
    return {
      ok: false,
      pesan: `Tipe berkas tidak cocok: browser menyebut "${klaim}" tetapi isi berkas adalah ${tipe.label}. Berkas ditolak.`,
    };
  }
  if (
    KATEGORI_HANYA_GAMBAR.includes(params.kategori) &&
    !tipe.mimeType.startsWith("image/")
  ) {
    return {
      ok: false,
      pesan: `${KATEGORI_BERKAS_LABEL[params.kategori]} hanya menerima gambar JPEG, PNG, atau WebP.`,
    };
  }
  return { ok: true, tipe };
}

/** Visibilitas akhir: hanya aset landing yang boleh publik. */
export function visibilitasAman(
  kategori: KategoriBerkas,
  diminta: VisibilitasBerkas,
): VisibilitasBerkas {
  return diminta === "PUBLIK" && KATEGORI_BOLEH_PUBLIK.includes(kategori)
    ? "PUBLIK"
    : "PRIVAT";
}

/**
 * Nama berkas aman untuk disimpan/ditampilkan: tanpa path, tanpa
 * karakter kontrol/quote, ekstensi mengikuti tipe terdeteksi.
 */
export function namaBerkasAman(
  namaAsli: string,
  tipe: TipeBerkasDiizinkan,
): string {
  const dasar = namaAsli
    .split(/[\\/]/)
    .pop()!
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 _-]+/g, "-")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .toLowerCase();
  return `${dasar || "berkas"}.${tipe.ekstensi}`;
}

export function formatUkuran(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

// --- Aturan akses ---

/** Role staf yang boleh melihat berkas per kategori (di tenant sendiri). */
export const ROLE_LIHAT_BERKAS: Record<KategoriBerkas, Role[]> = {
  // Berkas PPDB hanya Admin/Kepala/Tata Usaha tenant.
  PPDB: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA"],
  FOTO_SISWA: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA", "GURU"],
  FOTO_GURU: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA", "GURU"],
  ARSIP_SURAT: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA"],
  LOGO: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA"],
  HERO: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA"],
  GALERI: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA"],
  BUKTI_BAYAR: [
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "TATA_USAHA",
    "BENDAHARA",
  ],
  MATERI_LMS: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU", "SISWA", "WALI_MURID"],
  TUGAS_LMS: ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU", "SISWA"],
};

/** Role yang boleh mengunggah/menghapus berkas (Kepala hanya melihat). */
export const ROLE_TULIS_BERKAS: Role[] = ["ADMIN_MADRASAH", "TATA_USAHA"];

export interface KonteksAksesBerkas {
  kategori: KategoriBerkas;
  visibilitas: VisibilitasBerkas;
  madrasahIdBerkas: string;
  /** Entitlement UPLOAD_BERKAS tenant pemilik berkas. */
  uploadAktif: boolean;
  /** Entitlement LANDING_PAGE_MADRASAH tenant pemilik berkas. */
  landingAktif: boolean;
  /** Landing tenant pemilik berkas berstatus TERBIT. */
  landingTerbit: boolean;
  /** Sesi tenant tervalidasi; null untuk pengunjung publik. */
  sesi: { madrasahId: string; role: Role; userId?: string } | null;
  /** Pengunggah berkas; wali/siswa boleh melihat bukti bayarnya sendiri. */
  diunggahOlehId?: string;
}

/**
 * Keputusan akses unduh/lihat berkas:
 * - Publik: hanya aset landing (LOGO/HERO/GALERI) yang ditandai PUBLIK,
 *   entitlement landing aktif, dan landing berstatus TERBIT.
 * - Privat: sesi tenant yang sama, entitlement upload aktif, dan role
 *   yang diizinkan untuk kategori tersebut. Operator tanpa membership
 *   tenant tidak pernah lolos (sesi tenant hanya ada lewat membership
 *   atau izin bantuan sementara yang tervalidasi di auth.ts).
 */
export function bolehAksesBerkas(k: KonteksAksesBerkas): boolean {
  const publik =
    k.visibilitas === "PUBLIK" &&
    KATEGORI_BOLEH_PUBLIK.includes(k.kategori) &&
    k.landingAktif &&
    k.landingTerbit;
  if (publik) return true;
  if (!k.sesi) return false;
  if (k.sesi.madrasahId !== k.madrasahIdBerkas) return false;
  if (!k.uploadAktif) return false;
  if (ROLE_LIHAT_BERKAS[k.kategori].includes(k.sesi.role)) return true;
  // Pengaju pembayaran (wali/siswa) melihat bukti bayar unggahannya
  // sendiri; bukti milik orang lain tetap tertutup.
  return (
    (k.kategori === "BUKTI_BAYAR" || k.kategori === "TUGAS_LMS") &&
    Boolean(k.sesi.userId) &&
    k.sesi.userId === k.diunggahOlehId
  );
}

/** Path kembali setelah aksi berkas: hanya daftar putih rute internal. */
export function pathKembaliAman(nilai: string | null | undefined): string {
  const path = (nilai ?? "").trim();
  const diizinkan =
    path === "/berkas" ||
    path === "/landing" ||
    path === "/persuratan" ||
    path === "/master/siswa" ||
    path === "/master/guru" ||
    /^\/ppdb\/[A-Za-z0-9_-]+$/.test(path) ||
    /^\/berkas\?kategori=[A-Z_]+$/.test(path);
  return diizinkan ? path : "/berkas";
}
