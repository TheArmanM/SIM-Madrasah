import { responsCsv, sesiEkspor } from "@/lib/csv";
import { headerTemplate, isJenisImpor } from "@/lib/impor-data";

/**
 * Template CSV impor data: /api/impor/template?jenis=siswa|guru|rombel|mapel
 * Admin tenant saja; operator bantuan ditolak, sama seperti halaman impor.
 * Isi hanya baris header (pemisah titik-koma + BOM, siap dibuka di Excel);
 * penjelasan kolom ada di halaman /impor-data.
 */
export async function GET(request: Request): Promise<Response> {
  const sesi = await sesiEkspor(["ADMIN_MADRASAH"], { larangBantuan: true });
  if (sesi instanceof Response) return sesi;

  const jenis = new URL(request.url).searchParams.get("jenis");
  if (!isJenisImpor(jenis)) {
    return new Response("Parameter jenis harus siswa, guru, rombel, atau mapel.", {
      status: 400,
    });
  }
  return responsCsv(`template-impor-${jenis}.csv`, [headerTemplate(jenis)]);
}
