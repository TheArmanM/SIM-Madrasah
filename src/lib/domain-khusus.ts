import { randomBytes } from "node:crypto";
import { domainToASCII } from "node:url";
import type { StatusDomainKhusus } from "@prisma/client";

// Add-on Domain Khusus — fondasi aman (Tahap 3).
//
// Yang sudah berjalan: pengajuan domain per tenant (entitlement
// DOMAIN_KHUSUS), token verifikasi kepemilikan lewat record DNS TXT,
// pemeriksaan TXT server-side, dan peninjauan operator
// (verifikasi/tolak/nonaktif). Operator tidak mengubah isi landing.
//
// Yang BELUM otomatis: domain khusus baru benar-benar melayani
// pengunjung setelah (1) TXT terverifikasi, (2) operator menambahkan
// domain itu secara manual sebagai custom domain di project Vercel
// (tanpa langkah ini host tidak pernah sampai ke aplikasi), dan
// (3) routing host diaktifkan lewat env DOMAIN_KHUSUS_ROUTING=1.
// Selama itu belum lengkap, alamat publik yang berlaku tetap
// /madrasah/<slug> dan /ppdb/<slug> di domain platform.

export const STATUS_DOMAIN_LABEL: Record<StatusDomainKhusus, string> = {
  DIAJUKAN: "Diajukan",
  MENUNGGU_DNS: "Menunggu DNS",
  TERVERIFIKASI: "Terverifikasi",
  DITOLAK: "Ditolak",
  NONAKTIF: "Nonaktif",
};

/** Status yang masih memakai kuota pengajuan dan memblokir duplikat. */
export const STATUS_DOMAIN_AKTIF: StatusDomainKhusus[] = [
  "DIAJUKAN",
  "MENUNGGU_DNS",
  "TERVERIFIKASI",
];

/** Batas pengajuan aktif per tenant agar tidak mengklaim banyak domain. */
export const MAKS_DOMAIN_AKTIF_PER_TENANT = 3;

export const DOMAIN_PLATFORM = "sim-madrasah.my.id";

/** Nama record TXT verifikasi untuk sebuah domain khusus. */
export function namaRecordTxt(domain: string): string {
  return `_sim-madrasah-verify.${domain}`;
}

/**
 * Token verifikasi kepemilikan. Nilai ini memang dipasang sebagai
 * record TXT publik di DNS pemilik domain, jadi bukan rahasia seperti
 * kata sandi; tetap hanya ditampilkan ke Admin/Kepala tenant pemilik
 * dan operator platform, dan tidak pernah ditulis ke audit log.
 */
export function buatTokenVerifikasi(): string {
  return `sim-madrasah-verify=${randomBytes(24).toString("hex")}`;
}

export type HasilNormalisasiDomain =
  | { ok: true; domain: string }
  | { ok: false; pesan: string };

const LABEL_SAH = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * Normalisasi + validasi domain khusus dari input pengguna.
 * Menerima bentuk yang biasa ditempel pengguna (dengan https://,
 * www. dipertahankan apa adanya sebagai subdomain, path, port, titik
 * di akhir, huruf besar, nama internasional -> punycode). Menolak
 * domain platform dan subdomainnya, *.vercel.app, alamat IP,
 * localhost, dan bentuk yang bukan domain publik yang sah.
 */
export function normalisasiDomain(
  mentah: string | null | undefined,
): HasilNormalisasiDomain {
  let teks = String(mentah ?? "").trim().toLowerCase();
  if (!teks) return { ok: false, pesan: "Domain wajib diisi." };
  // Buang skema, path/query/fragment, dan port bila pengguna menempel URL.
  teks = teks.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  teks = teks.split(/[/?#]/)[0];
  teks = teks.replace(/:\d+$/, "");
  teks = teks.replace(/\.+$/, "");
  if (!teks || /\s/.test(teks) || teks.includes("_") || teks.includes("@")) {
    return { ok: false, pesan: "Format domain tidak valid." };
  }
  // Nama internasional dinormalisasi ke punycode (xn--...).
  const ascii = domainToASCII(teks);
  if (!ascii) return { ok: false, pesan: "Format domain tidak valid." };
  const domain = ascii.toLowerCase().replace(/\.+$/, "");
  if (domain.length > 253) {
    return { ok: false, pesan: "Domain terlalu panjang." };
  }
  const label = domain.split(".");
  if (label.length < 2) {
    return {
      ok: false,
      pesan: "Domain harus lengkap dengan akhiran, mis. madrasah.sch.id.",
    };
  }
  if (label.some((l) => !LABEL_SAH.test(l))) {
    return { ok: false, pesan: "Format domain tidak valid." };
  }
  const tld = label[label.length - 1];
  if (!/^[a-z]{2,}$/.test(tld) && !tld.startsWith("xn--")) {
    return { ok: false, pesan: "Akhiran domain tidak valid." };
  }
  // Alamat IP bukan domain khusus.
  if (label.every((l) => /^\d+$/.test(l))) {
    return { ok: false, pesan: "Alamat IP tidak dapat diajukan sebagai domain." };
  }
  if (
    domain === "localhost" ||
    domain.endsWith(".localhost") ||
    domain.endsWith(".local") ||
    domain.endsWith(".internal") ||
    domain.endsWith(".example") ||
    domain.endsWith(".invalid") ||
    domain.endsWith(".test")
  ) {
    return { ok: false, pesan: "Domain tersebut tidak dapat diajukan." };
  }
  if (
    domain === DOMAIN_PLATFORM ||
    domain.endsWith(`.${DOMAIN_PLATFORM}`)
  ) {
    return {
      ok: false,
      pesan:
        "Domain platform dan subdomainnya tidak dapat diajukan sebagai domain khusus.",
    };
  }
  if (domain === "vercel.app" || domain.endsWith(".vercel.app")) {
    return {
      ok: false,
      pesan: "Alamat vercel.app tidak dapat diajukan sebagai domain khusus.",
    };
  }
  return { ok: true, domain };
}

export type HasilValidasiPengajuan =
  | { ok: true; domain: string }
  | { ok: false; pesan: string };

/**
 * Aturan pengajuan domain yang dapat diuji tanpa database:
 * entitlement harus aktif, domain sah, belum terdaftar di tenant
 * mana pun (duplikat ditolak), dan kuota pengajuan aktif tenant
 * belum penuh.
 */
export function validasiPengajuanDomain(params: {
  entitlementAktif: boolean;
  domainMentah: string | null | undefined;
  domainSudahTerdaftar: boolean;
  jumlahAktifTenant: number;
}): HasilValidasiPengajuan {
  if (!params.entitlementAktif) {
    return {
      ok: false,
      pesan:
        "Fitur tambahan Domain Khusus belum aktif untuk madrasah ini. Hubungi operator platform untuk mengaktifkannya.",
    };
  }
  const hasil = normalisasiDomain(params.domainMentah);
  if (!hasil.ok) return hasil;
  if (params.domainSudahTerdaftar) {
    return {
      ok: false,
      pesan: "Domain tersebut sudah terdaftar di platform.",
    };
  }
  if (params.jumlahAktifTenant >= MAKS_DOMAIN_AKTIF_PER_TENANT) {
    return {
      ok: false,
      pesan: `Maksimal ${MAKS_DOMAIN_AKTIF_PER_TENANT} domain aktif per madrasah. Nonaktifkan pengajuan lama terlebih dahulu.`,
    };
  }
  return { ok: true, domain: hasil.domain };
}

/**
 * Apakah kumpulan record TXT hasil resolver memuat token persis.
 * Record TXT dapat terpecah beberapa potongan string; potongan
 * digabung tanpa pemisah sesuai aturan DNS.
 */
export function txtCocok(
  records: string[][],
  token: string,
): boolean {
  const target = token.trim();
  return records.some((potongan) => {
    const nilai = potongan.join("").trim().replace(/^"|"$/g, "");
    return nilai === target;
  });
}

export type ResolverTxt = (nama: string) => Promise<string[][]>;

export interface HasilPeriksaDns {
  cocok: boolean;
  pesan: string;
}

/**
 * Periksa record TXT verifikasi lewat DNS publik. Resolver dapat
 * disuntik untuk pengujian; bawaan memakai node:dns resolveTxt
 * dengan batas waktu agar aksi tidak menggantung. Semua kegagalan
 * (belum ada record, NXDOMAIN, timeout, jaringan) dijawab pesan
 * aman yang dapat ditindaklanjuti, tidak pernah melempar error.
 */
export async function periksaDnsTxt(
  domain: string,
  token: string,
  resolver?: ResolverTxt,
  batasWaktuMs = 5000,
): Promise<HasilPeriksaDns> {
  const nama = namaRecordTxt(domain);
  const jalankan: ResolverTxt =
    resolver ??
    (async (n) => {
      const dns = await import("node:dns/promises");
      return dns.resolveTxt(n);
    });
  try {
    const records = await Promise.race([
      jalankan(nama),
      new Promise<never>((_, tolak) =>
        setTimeout(() => tolak(new Error("DNS_TIMEOUT")), batasWaktuMs),
      ),
    ]);
    if (txtCocok(records, token)) {
      return {
        cocok: true,
        pesan:
          "Record TXT verifikasi ditemukan dan cocok. Kepemilikan domain terbukti; menunggu verifikasi operator.",
      };
    }
    return {
      cocok: false,
      pesan:
        "Record TXT ditemukan tetapi isinya belum cocok dengan token verifikasi. Periksa kembali nilai TXT yang dipasang.",
    };
  } catch (e) {
    const kode =
      e instanceof Error && "code" in e
        ? String((e as { code?: unknown }).code ?? "")
        : "";
    if (e instanceof Error && e.message === "DNS_TIMEOUT") {
      return {
        cocok: false,
        pesan:
          "Pemeriksaan DNS kehabisan waktu. Coba lagi beberapa saat; propagasi DNS dapat memakan waktu.",
      };
    }
    if (kode === "ENOTFOUND" || kode === "ENODATA" || kode === "NXDOMAIN") {
      return {
        cocok: false,
        pesan:
          "Record TXT verifikasi belum ditemukan. Pasang record TXT sesuai instruksi, tunggu propagasi DNS, lalu periksa lagi.",
      };
    }
    return {
      cocok: false,
      pesan:
        "Pemeriksaan DNS gagal sementara. Coba lagi beberapa saat; bila berulang, hubungi operator platform.",
    };
  }
}

export interface InstruksiDns {
  txt: { nama: string; nilai: string };
  catatan: string[];
}

/**
 * Instruksi DNS yang jujur: TXT untuk bukti kepemilikan sekarang;
 * CNAME/A ke Vercel hanya setelah operator mengonfirmasi target
 * persisnya (domain harus ditambahkan manual di project Vercel
 * terlebih dahulu) — jangan mengklaim domain sudah aktif.
 */
export function instruksiDns(domain: string, token: string): InstruksiDns {
  return {
    txt: { nama: namaRecordTxt(domain), nilai: token },
    catatan: [
      "Pasang record TXT di atas pada pengelola DNS domain Anda untuk membuktikan kepemilikan, lalu tekan Periksa DNS.",
      "Jangan mengubah record CNAME/A domain dulu. Setelah TXT terverifikasi, operator platform menambahkan domain ini secara manual sebagai custom domain di project Vercel dan memberi tahu target CNAME (untuk subdomain) atau A (untuk domain utama) yang persis harus dipasang.",
      "Domain khusus belum melayani pengunjung sampai TXT terverifikasi, custom domain Vercel terpasang, dan routing host diaktifkan operator. Selama itu landing tetap di alamat /madrasah/<slug> pada domain platform.",
    ],
  };
}
