// Routing host — aturan murni, aman untuk proxy.
//
// Brand publik tunggal: SIM Sekolah. Domain lama SIM Madrasah
// (sim-madrasah.my.id, app., www.) di-redirect permanen ke domain
// SIM Sekolah dengan path/query dipertahankan; domain dan emailnya
// tidak dihapus. Alamat *.vercel.app dan localhost tidak diubah. Host domain khusus
// hanya diarahkan ke landing tenant bila seluruh syarat terpenuhi:
// routing diaktifkan operator (env DOMAIN_KHUSUS_ROUTING=1), domain
// berstatus TERVERIFIKASI, entitlement DOMAIN_KHUSUS tenant aktif,
// dan landing tenant TERBIT. Host tak dikenal/tidak terverifikasi
// diteruskan apa adanya tanpa membocorkan tenant mana pun.
//
// Catatan batas platform: host domain khusus hanya sampai ke
// aplikasi bila operator sudah menambahkan domain itu secara manual
// sebagai custom domain di project Vercel. Tanpa langkah manual itu
// tidak ada request yang mencapai proxy ini.

export const HOST_PLATFORM = new Set([
  "simsekolahku.my.id",
  "app.simsekolahku.my.id",
  "www.simsekolahku.my.id",
  "sim-madrasah.my.id",
  "app.sim-madrasah.my.id",
  "www.sim-madrasah.my.id",
  "localhost",
  "127.0.0.1",
]);

const TUJUAN_REDIRECT_BRAND_LAMA: Record<string, string> = {
  "sim-madrasah.my.id": "https://simsekolahku.my.id",
  "www.sim-madrasah.my.id": "https://simsekolahku.my.id",
  "app.sim-madrasah.my.id": "https://app.simsekolahku.my.id",
};

/**
 * Tujuan redirect permanen brand lama SIM Madrasah -> SIM Sekolah.
 * Path dan query dipertahankan agar tautan login/demo/PPDB lama
 * tidak putus. Null untuk host lain.
 */
export function tujuanRedirectBrandLama(
  host: string | null | undefined,
  pathname: string,
  search: string,
): string | null {
  const bersih = normalisasiHost(host);
  if (!bersih) return null;
  const asal = TUJUAN_REDIRECT_BRAND_LAMA[bersih];
  if (!asal) return null;
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${asal}${path}${search}`;
}

/** Normalisasi header Host: huruf kecil, tanpa port/titik akhir. */
export function normalisasiHost(
  host: string | null | undefined,
): string | null {
  if (!host) return null;
  let bersih = host.trim().toLowerCase();
  if (!bersih) return null;
  if (bersih.startsWith("[")) {
    // IPv6 literal, mis. [::1]:3000 — bukan domain khusus.
    const tutup = bersih.indexOf("]");
    bersih = tutup >= 0 ? bersih.slice(1, tutup) : bersih;
    return bersih || null;
  }
  bersih = bersih.split(":")[0].replace(/\.+$/, "");
  return bersih || null;
}

export function adalahHostPlatform(
  host: string | null | undefined,
): boolean {
  const bersih = normalisasiHost(host);
  if (!bersih) return true;
  return (
    HOST_PLATFORM.has(bersih) ||
    bersih.endsWith(".sim-madrasah.my.id") ||
    bersih === "vercel.app" ||
    bersih.endsWith(".vercel.app") ||
    bersih.endsWith(".localhost")
  );
}

export interface PemetaanDomainKhusus {
  domain: string;
  slug: string;
  status: string;
  entitlementAktif: boolean;
  landingTerbit: boolean;
}

export type RencanaRewrite =
  | { aksi: "lewat" }
  | { aksi: "rewrite"; tujuan: string };

/**
 * Keputusan routing untuk satu request. Hanya dua alamat publik
 * tenant yang dipetakan dari domain khusus: "/" -> landing
 * /madrasah/<slug> dan "/ppdb" -> /ppdb/<slug>. Path lain (login,
 * dashboard, API, aset) diteruskan apa adanya agar aplikasi tetap
 * berjalan normal di host mana pun.
 */
export function rencanaRewriteDomainKhusus(params: {
  host: string | null | undefined;
  pathname: string;
  routingAktif: boolean;
  pemetaan: PemetaanDomainKhusus | null;
}): RencanaRewrite {
  if (!params.routingAktif) return { aksi: "lewat" };
  const host = normalisasiHost(params.host);
  if (!host || adalahHostPlatform(host)) return { aksi: "lewat" };
  const p = params.pemetaan;
  if (
    !p ||
    p.domain !== host ||
    p.status !== "TERVERIFIKASI" ||
    !p.entitlementAktif ||
    !p.landingTerbit ||
    !p.slug
  ) {
    return { aksi: "lewat" };
  }
  if (params.pathname === "/") {
    return { aksi: "rewrite", tujuan: `/madrasah/${p.slug}` };
  }
  if (params.pathname === "/ppdb" || params.pathname === "/ppdb/") {
    return { aksi: "rewrite", tujuan: `/ppdb/${p.slug}` };
  }
  return { aksi: "lewat" };
}
