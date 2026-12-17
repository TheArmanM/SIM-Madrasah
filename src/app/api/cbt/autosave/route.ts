import { prisma } from "@/lib/prisma";
import { getSession, validasiTenant } from "@/lib/auth";
import { tenantPunyaFitur } from "@/lib/fitur";
import { batasPengerjaan } from "@/lib/cbt-lms";
import { siswaIdsPortal } from "@/lib/cbt-lms-server";

/**
 * Autosave jawaban CBT per soal.
 * Keamanan: sesi divalidasi ulang ke database, hanya role SISWA tanpa
 * akses bantuan, pengerjaan harus milik siswa itu di tenant sesi, ujian
 * harus TERBIT dan belum melewati batas durasi/jadwal, soal harus bagian
 * dari ujian, dan jawaban pilihan ganda harus salah satu opsi (atau kosong).
 * Token tidak diminta ulang: token dicek saat mulai ujian dan keberadaan
 * pengerjaan BERLANGSUNG adalah buktinya.
 */
export async function POST(request: Request): Promise<Response> {
  const json = (body: unknown, status: number) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });

  const mentah = await getSession();
  if (!mentah?.madrasahId || !mentah.role) {
    return json({ ok: false, pesan: "Belum masuk." }, 401);
  }
  const hasil = await validasiTenant(mentah);
  if (!hasil) return json({ ok: false, pesan: "Akses ditolak." }, 403);
  const { session } = hasil;
  if (session.role !== "SISWA" || session.aksesBantuanId) {
    return json({ ok: false, pesan: "Autosave hanya untuk siswa peserta ujian." }, 403);
  }
  if (
    (hasil.statusLangganan === "NONAKTIF" || hasil.penghapusanDiminta) &&
    !session.aksesBantuanId
  ) {
    return json({ ok: false, pesan: "Langganan sekolah/madrasah nonaktif." }, 403);
  }
  if (!(await tenantPunyaFitur(session.madrasahId, "CBT_UJIAN_ONLINE"))) {
    return json({ ok: false, pesan: "Fitur CBT belum aktif." }, 403);
  }

  let body: { ujianId?: unknown; bankSoalId?: unknown; jawaban?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ ok: false, pesan: "Data autosave tidak valid." }, 400);
  }
  const ujianId = typeof body.ujianId === "string" ? body.ujianId : "";
  const bankSoalId = typeof body.bankSoalId === "string" ? body.bankSoalId : "";
  const jawaban = typeof body.jawaban === "string" ? body.jawaban.slice(0, 10000) : null;
  if (!ujianId || !bankSoalId || jawaban === null) {
    return json({ ok: false, pesan: "Data autosave tidak valid." }, 400);
  }

  const siswaIds = await siswaIdsPortal(session);
  const pengerjaan = await prisma.pengerjaanUjian.findFirst({
    where: {
      ujianId,
      siswaId: { in: siswaIds },
      status: "BERLANGSUNG",
      ujian: { madrasahId: session.madrasahId, status: "TERBIT" },
    },
    include: { ujian: true },
  });
  if (!pengerjaan) {
    return json(
      { ok: false, pesan: "Pengerjaan tidak ditemukan atau sudah selesai." },
      404,
    );
  }
  const batas = batasPengerjaan(
    pengerjaan.mulaiAt,
    pengerjaan.ujian.durasiMenit,
    pengerjaan.ujian.selesaiAt,
  );
  if (new Date() > batas) {
    return json(
      { ok: false, pesan: "Waktu pengerjaan habis. Kumpulkan ujian untuk finalisasi." },
      409,
    );
  }

  const soalUjian = await prisma.ujianSoal.findUnique({
    where: { ujianId_bankSoalId: { ujianId, bankSoalId } },
    include: { bankSoal: true },
  });
  if (!soalUjian) {
    return json({ ok: false, pesan: "Soal bukan bagian dari ujian ini." }, 400);
  }
  if (soalUjian.bankSoal.jenis === "PILIHAN_GANDA" && jawaban.trim() !== "") {
    const opsi = Array.isArray(soalUjian.bankSoal.opsi)
      ? (soalUjian.bankSoal.opsi as string[])
      : [];
    if (!opsi.includes(jawaban)) {
      return json({ ok: false, pesan: "Jawaban bukan salah satu opsi soal." }, 400);
    }
  }

  const tersimpan = await prisma.jawabanUjian.upsert({
    where: { pengerjaanId_bankSoalId: { pengerjaanId: pengerjaan.id, bankSoalId } },
    update: { jawaban },
    create: { pengerjaanId: pengerjaan.id, bankSoalId, jawaban },
    select: { updatedAt: true },
  });
  return json({ ok: true, tersimpanAt: tersimpan.updatedAt.toISOString() }, 200);
}
