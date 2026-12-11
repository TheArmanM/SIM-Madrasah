import type { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";

// Tahap akhir: ekspor CSV terfilter tenant + role, BOM UTF-8 untuk Excel.

export async function sesiEkspor(
  roles: Role[],
): Promise<{ madrasahId: string; role: Role } | Response> {
  const session = await getSession();
  if (!session?.madrasahId || !session.role) {
    return new Response("Belum masuk.", { status: 401 });
  }
  if (!roles.includes(session.role)) {
    return new Response("Akses ditolak.", { status: 403 });
  }
  return { madrasahId: session.madrasahId, role: session.role };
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
