import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  adalahHostPlatform,
  normalisasiHost,
  rencanaRewriteDomainKhusus,
  tujuanRedirectBrandLama,
  type PemetaanDomainKhusus,
} from "@/lib/routing-domain";

// Routing host Domain Khusus (fondasi, mati secara default).
//
// Hanya berjalan bila env DOMAIN_KHUSUS_ROUTING=1 dan hanya untuk
// alamat "/" dan "/ppdb" (lihat matcher). Domain platform, app.,
// www., dan *.vercel.app tidak pernah diubah. Host domain khusus
// diarahkan ke landing/PPDB tenant hanya bila domain TERVERIFIKASI,
// entitlement DOMAIN_KHUSUS aktif, landing TERBIT, dan langganan
// tidak nonaktif; host tak dikenal diteruskan apa adanya.
//
// Batas platform yang harus dipahami operator: request host domain
// khusus hanya sampai ke aplikasi bila domain itu sudah ditambahkan
// secara manual sebagai custom domain di project Vercel dan DNS
// CNAME/A pemilik domain mengarah ke target Vercel. Fondasi ini
// tidak mengklaim langkah manual itu sudah dilakukan.

const cache = new Map<
  string,
  { berakhirAt: number; pemetaan: PemetaanDomainKhusus | null }
>();
const TTL_CACHE_MS = 60_000;

async function pemetaanDariHost(
  host: string,
): Promise<PemetaanDomainKhusus | null> {
  const tersimpan = cache.get(host);
  if (tersimpan && tersimpan.berakhirAt > Date.now()) {
    return tersimpan.pemetaan;
  }
  let pemetaan: PemetaanDomainKhusus | null = null;
  try {
    const baris = await prisma.domainKhususMadrasah.findUnique({
      where: { domain: host },
      select: {
        domain: true,
        status: true,
        madrasah: {
          select: {
            slug: true,
            statusLangganan: true,
            hapusDimintaAt: true,
            deletedAt: true,
            fiturTambahan: {
              where: { kode: "DOMAIN_KHUSUS", isAktif: true },
              select: { id: true },
            },
            landingMadrasah: { select: { status: true } },
          },
        },
      },
    });
    if (
      baris &&
      !baris.madrasah.deletedAt &&
      baris.madrasah.statusLangganan !== "NONAKTIF" &&
      !baris.madrasah.hapusDimintaAt
    ) {
      pemetaan = {
        domain: baris.domain,
        slug: baris.madrasah.slug,
        status: baris.status,
        entitlementAktif: baris.madrasah.fiturTambahan.length > 0,
        landingTerbit: baris.madrasah.landingMadrasah?.status === "TERBIT",
      };
    }
  } catch {
    // Kegagalan database tidak boleh menjatuhkan request publik;
    // host diteruskan apa adanya (tanpa membocorkan tenant).
    pemetaan = null;
  }
  cache.set(host, { berakhirAt: Date.now() + TTL_CACHE_MS, pemetaan });
  return pemetaan;
}

export async function proxy(request: NextRequest) {
  // Brand tunggal SIM Sekolah: domain lama SIM Madrasah redirect
  // permanen (308) ke domain SIM Sekolah, path/query dipertahankan.
  const tujuanRedirect = tujuanRedirectBrandLama(
    request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
    request.nextUrl.pathname,
    request.nextUrl.search,
  );
  if (tujuanRedirect) {
    return NextResponse.redirect(tujuanRedirect, 308);
  }
  if (process.env.DOMAIN_KHUSUS_ROUTING !== "1") {
    return NextResponse.next();
  }
  const host = normalisasiHost(request.headers.get("host"));
  if (!host || adalahHostPlatform(host)) return NextResponse.next();
  const pemetaan = await pemetaanDariHost(host);
  const rencana = rencanaRewriteDomainKhusus({
    host,
    pathname: request.nextUrl.pathname,
    routingAktif: true,
    pemetaan,
  });
  if (rencana.aksi !== "rewrite") return NextResponse.next();
  const tujuan = request.nextUrl.clone();
  tujuan.pathname = rencana.tujuan;
  return NextResponse.rewrite(tujuan);
}

export const config = {
  // Semua path: redirect brand lama harus menangkap login/demo lama.
  // Rewrite domain khusus tetap hanya "/" dan "/ppdb" (diperiksa di
  // rencanaRewriteDomainKhusus).
  matcher: ["/:path*"],
};
