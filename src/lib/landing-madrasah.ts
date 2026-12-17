import type { Role, StatusLandingMadrasah } from "@prisma/client";

// Add-on Landing Page Madrasah — aturan murni (tanpa database).
// Admin Madrasah mengedit draf dan mengajukan publikasi, Kepala
// Madrasah menyetujui/menolak. Bila satu orang memegang kedua role,
// ia berpindah konteks role lewat pemilih madrasah (membership
// ADMIN_MADRASAH dan KEPALA_MADRASAH terpisah). Operator platform
// hanya mengatur entitlement, tidak mengubah isi landing.

export const STATUS_LANDING_LABEL: Record<StatusLandingMadrasah, string> = {
  DRAF: "Draf",
  MENUNGGU_PERSETUJUAN: "Menunggu Persetujuan Kepala",
  TERBIT: "Terbit (Publik)",
};

export interface WarnaAksen {
  kode: string;
  label: string;
  /** Warna utama (header/hero/tombol). */
  utama: string;
  /** Warna gelap untuk gradasi hero. */
  gelap: string;
  /** Warna lembut untuk latar seksi. */
  lembut: string;
  /** Aksen emas/kontras untuk garis dan badge. */
  aksen: string;
}

/** Pilihan warna aksen terbatas; input bebas tidak diterima server. */
export const WARNA_AKSEN_LIST: WarnaAksen[] = [
  {
    kode: "EMERALD",
    label: "Zamrud & Emas",
    utama: "#065f46",
    gelap: "#022c22",
    lembut: "#ecfdf5",
    aksen: "#f59e0b",
  },
  {
    kode: "TEAL",
    label: "Teal & Krem",
    utama: "#0f766e",
    gelap: "#042f2e",
    lembut: "#f0fdfa",
    aksen: "#d97706",
  },
  {
    kode: "NAVY",
    label: "Navy & Emas",
    utama: "#1e3a8a",
    gelap: "#0b1e4b",
    lembut: "#eff6ff",
    aksen: "#f59e0b",
  },
  {
    kode: "BIRU",
    label: "Biru & Cyan",
    utama: "#1d4ed8",
    gelap: "#172554",
    lembut: "#eff6ff",
    aksen: "#06b6d4",
  },
  {
    kode: "MAROON",
    label: "Marun & Emas",
    utama: "#7f1d1d",
    gelap: "#450a0a",
    lembut: "#fef2f2",
    aksen: "#f59e0b",
  },
  {
    kode: "UNGU",
    label: "Ungu & Emas",
    utama: "#5b21b6",
    gelap: "#2e1065",
    lembut: "#f5f3ff",
    aksen: "#f59e0b",
  },
  {
    kode: "COKLAT",
    label: "Cokelat & Krem",
    utama: "#78350f",
    gelap: "#451a03",
    lembut: "#fffbeb",
    aksen: "#059669",
  },
];

export const TEMPLATE_LANDING_LIST = [
  {
    kode: "STANDAR",
    label: "Standar",
    keterangan: "Tampilan profil sekolah/madrasah yang ringkas.",
  },
  {
    kode: "PREMIUM",
    label: "Premium — Modern Sekolah/Madrasah",
    keterangan:
      "Hero besar, statistik, program, fasilitas, galeri, dan PPDB seperti landing platform. Logo, warna, foto, dan isi tetap milik sekolah/madrasah.",
  },
] as const;

export type KodeTemplateLanding =
  (typeof TEMPLATE_LANDING_LIST)[number]["kode"];

export function templateLandingDariKode(
  kode: string | null | undefined,
): KodeTemplateLanding {
  return kode === "PREMIUM" ? "PREMIUM" : "STANDAR";
}

export function warnaAksenDariKode(kode: string | null | undefined): WarnaAksen {
  return (
    WARNA_AKSEN_LIST.find((w) => w.kode === kode) ?? WARNA_AKSEN_LIST[0]
  );
}

export type AksiLanding =
  | "EDIT"
  | "AJUKAN"
  | "SETUJUI"
  | "TOLAK"
  | "TURUNKAN";

/**
 * Transisi status landing yang sah per aksi dan role.
 * Mengedit isi/aset saat MENUNGGU_PERSETUJUAN atau TERBIT mengembalikan
 * status ke DRAF agar perubahan melewati persetujuan Kepala lagi.
 * Mengembalikan status baru, atau null bila transisi tidak sah.
 */
export function transisiLanding(
  status: StatusLandingMadrasah,
  aksi: AksiLanding,
  role: Role,
): StatusLandingMadrasah | null {
  switch (aksi) {
    case "EDIT":
      return role === "ADMIN_MADRASAH" ? "DRAF" : null;
    case "AJUKAN":
      return role === "ADMIN_MADRASAH" && status === "DRAF"
        ? "MENUNGGU_PERSETUJUAN"
        : null;
    case "SETUJUI":
      return role === "KEPALA_MADRASAH" && status === "MENUNGGU_PERSETUJUAN"
        ? "TERBIT"
        : null;
    case "TOLAK":
      return role === "KEPALA_MADRASAH" && status === "MENUNGGU_PERSETUJUAN"
        ? "DRAF"
        : null;
    case "TURUNKAN":
      return (role === "ADMIN_MADRASAH" || role === "KEPALA_MADRASAH") &&
        status === "TERBIT"
        ? "DRAF"
        : null;
  }
}

/** Landing hanya tampil publik bila entitlement aktif dan TERBIT. */
export function landingTampilPublik(params: {
  entitlementAktif: boolean;
  status: StatusLandingMadrasah | null | undefined;
  langgananNonaktif: boolean;
  penghapusanDiminta: boolean;
}): boolean {
  return (
    params.entitlementAktif &&
    params.status === "TERBIT" &&
    !params.langgananNonaktif &&
    !params.penghapusanDiminta
  );
}

/** Alamat publik landing saat ini berbasis slug tenant. */
export function pathLandingPublik(slug: string): string {
  return `/madrasah/${slug}`;
}

const SUBDOMAIN_PLATFORM = new Set(["app", "www", "api", "mail"]);

/**
 * Resolusi slug tenant dari host untuk subdomain menyusul, mis.
 * `madrasah-demo.sim-madrasah.my.id` -> `madrasah-demo`.
 * CATATAN: wildcard subdomain BELUM aktif (DNS/Vercel belum
 * dikonfigurasi); helper ini disiapkan agar tahap domain tinggal
 * memasang routing, bukan mengklaim subdomain sudah berjalan.
 * Alamat yang berlaku sekarang adalah pathLandingPublik(slug).
 */
export function slugDariHost(
  host: string | null | undefined,
  domainPlatform = "sim-madrasah.my.id",
): string | null {
  if (!host) return null;
  const bersih = host.trim().toLowerCase().split(":")[0];
  const akhiran = `.${domainPlatform.toLowerCase()}`;
  if (!bersih.endsWith(akhiran)) return null;
  const slug = bersih.slice(0, -akhiran.length);
  if (!slug || slug.includes(".") || SUBDOMAIN_PLATFORM.has(slug)) {
    return null;
  }
  return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug) ? slug : null;
}

/** Tautan peta hanya boleh https (menolak javascript:/data: dll). */
export function tautanPetaAman(nilai: string): string | null {
  const teks = nilai.trim();
  if (!teks) return null;
  try {
    const url = new URL(teks);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Pecah field satu-butir-per-baris (program/fasilitas/misi). */
export function daftarBaris(teks: string | null | undefined): string[] {
  return (teks ?? "")
    .split(/\r?\n/)
    .map((b) => b.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 24);
}
