import { getSession, validasiTenant } from "@/lib/auth";
import { ambilBerkasTerizinkan } from "@/lib/storage-berkas";

// Rute lihat/unduh berkas. Semua penolakan menjawab 404 agar
// keberadaan berkas privat tenant lain tidak dapat ditebak.
// - Berkas publik landing: hanya LOGO/HERO/GALERI berstatus PUBLIK
//   saat entitlement landing aktif dan landing TERBIT.
// - Berkas privat: sesi tenant yang sama + entitlement upload aktif +
//   role yang diizinkan per kategori (mis. PPDB hanya Admin/Kepala/TU).
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const mentah = await getSession();
  const hasilTenant = mentah?.madrasahId
    ? await validasiTenant(mentah)
    : null;
  const sesi = hasilTenant
    ? {
        madrasahId: hasilTenant.session.madrasahId,
        role: hasilTenant.session.role,
        userId: hasilTenant.session.userId,
      }
    : null;

  const hasil = await ambilBerkasTerizinkan(id, sesi);
  if (!hasil) {
    return new Response("Berkas tidak ditemukan.", { status: 404 });
  }

  const unduh = new URL(request.url).searchParams.get("unduh") === "1";
  const nama = hasil.berkas.namaAman;
  return new Response(new Uint8Array(hasil.data), {
    headers: {
      "Content-Type": hasil.berkas.mimeType,
      "Content-Length": String(hasil.data.length),
      "Content-Disposition": `${unduh ? "attachment" : "inline"}; filename="${nama}"; filename*=UTF-8''${encodeURIComponent(nama)}`,
      "X-Content-Type-Options": "nosniff",
      // Isi berkas tidak boleh menjalankan skrip di origin aplikasi.
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": hasil.publik
        ? "public, max-age=300, must-revalidate"
        : "private, no-store",
    },
  });
}
