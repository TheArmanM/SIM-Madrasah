import type { Role } from "@prisma/client";
import { getSession, validasiTenant } from "@/lib/auth";

// Ekspor CSV terfilter tenant + role, BOM UTF-8 untuk Excel.
// Sesi divalidasi ulang ke database: membership/izin yang sudah dicabut
// dan tenant nonaktif tidak dapat mengekspor lewat JWT lama.

export async function sesiEkspor(
  roles: Role[],
  opsi: { izinkanNonaktif?: boolean; larangBantuan?: boolean } = {},
): Promise<{ userId: string; madrasahId: string; role: Role } | Response> {
  const mentah = await getSession();
  if (!mentah?.madrasahId || !mentah.role) {
    return new Response("Belum masuk.", { status: 401 });
  }
  const hasil = await validasiTenant(mentah);
  if (!hasil) return new Response("Akses ditolak.", { status: 403 });
  const { session } = hasil;
  if (opsi.larangBantuan && session.aksesBantuanId) {
    return new Response("Akses ditolak.", { status: 403 });
  }
  const nonaktif =
    hasil.statusLangganan === "NONAKTIF" || hasil.penghapusanDiminta;
  if (nonaktif && !opsi.izinkanNonaktif && !session.aksesBantuanId) {
    return new Response("Langganan madrasah nonaktif.", { status: 403 });
  }
  if (!roles.includes(session.role)) {
    return new Response("Akses ditolak.", { status: 403 });
  }
  return { userId: session.userId, madrasahId: session.madrasahId, role: session.role };
}

function selCsv(nilai: string | number | null | undefined): string {
  const teks = nilai === null || nilai === undefined ? "" : String(nilai);
  return /[",\n\r;]/.test(teks) ? `"${teks.replace(/"/g, '""')}"` : teks;
}

export function responsCsv(
  namaBerkas: string,
  baris: (string | number | null | undefined)[][],
): Response {
  const isi = "\uFEFF" + baris.map((b) => b.map(selCsv).join(";")).join("\r\n") + "\r\n";
  return new Response(isi, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${namaBerkas}"`,
      "Cache-Control": "no-store",
    },
  });
}
