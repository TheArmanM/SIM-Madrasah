"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur, tenantPunyaFitur } from "@/lib/fitur";
import { nilaiPilihanGanda, ujianBisaDikerjakan, batasPengerjaan } from "@/lib/cbt-lms";
import { siswaIdsPortal } from "@/lib/cbt-lms-server";
import { penyimpananBerkas } from "@/lib/storage-berkas";

const PENULIS = ["ADMIN_MADRASAH", "GURU"] as const;
function gagal(path: string, pesan: string): never { redirect(`${path}?error=${encodeURIComponent(pesan)}`); }
function selesai(path: string, pesan: string): never { revalidatePath(path); redirect(`${path}?sukses=${encodeURIComponent(pesan)}`); }
const teks = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opsional = (fd: FormData, k: string) => teks(fd, k) || null;
async function guruId(session: { userId: string; madrasahId: string }) {
  const g = await prisma.guru.findFirst({ where: { madrasahId: session.madrasahId, userId: session.userId }, select: { id: true } });
  return g?.id ?? null;
}
async function unggahOpsional(fd: FormData, session: { userId: string; madrasahId: string }, kategori: "MATERI_LMS" | "TUGAS_LMS", path: string) {
  const file = fd.get("berkas");
  if (!(file instanceof File) || file.size === 0) return null;
  if (!(await tenantPunyaFitur(session.madrasahId, "UPLOAD_BERKAS"))) gagal(path, "Upload berkas belum aktif untuk tenant ini.");
  const hasil = await penyimpananBerkas.simpan({ madrasahId: session.madrasahId, diunggahOlehId: session.userId, kategori, file: file as File, keterangan: kategori === "MATERI_LMS" ? "Materi LMS" : "Pengumpulan tugas LMS", relasi: {} });
  if (!hasil.ok) gagal(path, hasil.pesan);
  return hasil.berkas.id;
}

export async function buatBankSoal(fd: FormData) {
  const session = await requireRole([...PENULIS], { larangBantuan: true });
  await requireFitur(session.madrasahId, "CBT_UJIAN_ONLINE");
  const jenis = teks(fd, "jenis") === "ESAI" ? "ESAI" : "PILIHAN_GANDA";
  const opsi = ["opsiA", "opsiB", "opsiC", "opsiD"].map((k) => teks(fd, k)).filter(Boolean);
  if (!teks(fd, "pertanyaan") || !teks(fd, "mataPelajaranId")) gagal("/cbt", "Pertanyaan dan mata pelajaran wajib diisi.");
  if (jenis === "PILIHAN_GANDA" && (opsi.length < 2 || !opsi.includes(teks(fd, "jawabanBenar")))) gagal("/cbt", "Soal pilihan ganda perlu minimal 2 opsi dan jawaban benar yang sama persis dengan salah satu opsi.");
  await prisma.bankSoal.create({ data: { madrasahId: session.madrasahId, mataPelajaranId: teks(fd, "mataPelajaranId"), guruId: await guruId(session), dibuatOlehId: session.userId, jenis, kategori: teks(fd, "kategori") || "Umum", tingkatKesulitan: teks(fd, "tingkatKesulitan") || "SEDANG", pertanyaan: teks(fd, "pertanyaan"), opsi: jenis === "PILIHAN_GANDA" ? opsi : undefined, jawabanBenar: jenis === "PILIHAN_GANDA" ? teks(fd, "jawabanBenar") : null, pembahasan: opsional(fd, "pembahasan"), poin: Math.max(1, Number(teks(fd, "poin")) || 10) } });
  selesai("/cbt", "Soal ditambahkan ke bank soal.");
}

export async function buatUjian(fd: FormData) {
  const session = await requireRole([...PENULIS], { larangBantuan: true });
  await requireFitur(session.madrasahId, "CBT_UJIAN_ONLINE");
  const soalIds = fd.getAll("soalIds").map(String).filter(Boolean);
  const mulaiAt = new Date(teks(fd, "mulaiAt")); const selesaiAt = new Date(teks(fd, "selesaiAt"));
  if (!teks(fd, "judul") || !soalIds.length || isNaN(mulaiAt.getTime()) || isNaN(selesaiAt.getTime()) || selesaiAt <= mulaiAt) gagal("/cbt", "Judul, soal, dan jadwal ujian yang valid wajib diisi.");
  const soal = await prisma.bankSoal.findMany({ where: { id: { in: soalIds }, madrasahId: session.madrasahId }, select: { id: true, poin: true } });
  if (soal.length !== soalIds.length) gagal("/cbt", "Ada soal yang tidak ditemukan di tenant ini.");
  const ujian = await prisma.ujian.create({ data: { madrasahId: session.madrasahId, mataPelajaranId: teks(fd, "mataPelajaranId"), rombelId: teks(fd, "rombelId"), guruId: await guruId(session), dibuatOlehId: session.userId, judul: teks(fd, "judul"), mulaiAt, selesaiAt, durasiMenit: Math.max(1, Number(teks(fd, "durasiMenit")) || 60), token: opsional(fd, "token"), acakSoal: fd.get("acakSoal") === "on", acakOpsi: fd.get("acakOpsi") === "on", status: teks(fd, "status") === "TERBIT" ? "TERBIT" : "DRAF", soal: { create: soal.map((s, i) => ({ bankSoalId: s.id, urutan: i, poin: s.poin })) } } });
  selesai(`/cbt/${ujian.id}`, "Ujian dibuat.");
}

export async function mulaiUjian(fd: FormData) {
  const session = await requireRole(["SISWA"], { larangBantuan: true });
  await requireFitur(session.madrasahId, "CBT_UJIAN_ONLINE");
  const ujianId = teks(fd, "ujianId");
  const ujian = await prisma.ujian.findFirst({ where: { id: ujianId, madrasahId: session.madrasahId, status: "TERBIT" } });
  if (!ujian) gagal("/cbt", "Ujian tidak ditemukan atau belum diterbitkan.");
  if (!ujianBisaDikerjakan(new Date(), ujian.mulaiAt, ujian.selesaiAt)) gagal("/cbt", "Ujian belum dibuka atau sudah ditutup.");
  if (ujian.token && teks(fd, "token") !== ujian.token) gagal("/cbt", "Token ujian salah.");
  const siswaIds = await siswaIdsPortal(session);
  const penempatan = await prisma.penempatanSiswa.findFirst({ where: { siswaId: { in: siswaIds }, rombelId: ujian.rombelId } });
  if (!penempatan) gagal("/cbt", "Kamu bukan peserta rombel ujian ini.");
  await prisma.pengerjaanUjian.upsert({ where: { ujianId_siswaId: { ujianId, siswaId: penempatan.siswaId } }, update: {}, create: { ujianId, siswaId: penempatan.siswaId } });
  redirect(`/cbt/${ujianId}`);
}

export async function simpanJawaban(fd: FormData) {
  const session = await requireRole(["SISWA"], { larangBantuan: true });
  await requireFitur(session.madrasahId, "CBT_UJIAN_ONLINE");
  const ujianId = teks(fd, "ujianId");
  const siswaIds = await siswaIdsPortal(session);
  const pengerjaan = await prisma.pengerjaanUjian.findFirst({ where: { ujianId, siswaId: { in: siswaIds }, status: "BERLANGSUNG" }, include: { ujian: true } });
  if (!pengerjaan) gagal(`/cbt/${ujianId}`, "Pengerjaan tidak ditemukan atau sudah selesai.");
  if (new Date() > batasPengerjaan(pengerjaan.mulaiAt, pengerjaan.ujian.durasiMenit, pengerjaan.ujian.selesaiAt)) gagal(`/cbt/${ujianId}`, "Waktu pengerjaan habis.");
  for (const [key, value] of fd.entries()) {
    if (!key.startsWith("jawaban_")) continue;
    const bankSoalId = key.slice("jawaban_".length);
    await prisma.jawabanUjian.upsert({ where: { pengerjaanId_bankSoalId: { pengerjaanId: pengerjaan.id, bankSoalId } }, update: { jawaban: String(value) }, create: { pengerjaanId: pengerjaan.id, bankSoalId, jawaban: String(value) } });
  }
  if (teks(fd, "aksi") !== "submit") selesai(`/cbt/${ujianId}`, "Jawaban tersimpan otomatis di server.");
  const soal = await prisma.ujianSoal.findMany({ where: { ujianId }, include: { bankSoal: true } });
  const jawaban = await prisma.jawabanUjian.findMany({ where: { pengerjaanId: pengerjaan.id } });
  let total = 0;
  for (const s of soal) {
    const j = jawaban.find((x) => x.bankSoalId === s.bankSoalId);
    if (s.bankSoal.jenis === "PILIHAN_GANDA") {
      const nilai = nilaiPilihanGanda(j?.jawaban ?? "", s.bankSoal.jawabanBenar, s.poin);
      total += nilai;
      if (j) await prisma.jawabanUjian.update({ where: { id: j.id }, data: { nilai } });
    }
  }
  await prisma.pengerjaanUjian.update({ where: { id: pengerjaan.id }, data: { status: "SELESAI", selesaiAt: new Date(), totalNilai: total } });
  selesai(`/cbt/${ujianId}`, "Ujian dikumpulkan. Nilai pilihan ganda dihitung otomatis; esai dinilai guru.");
}

export async function nilaiEsai(fd: FormData) {
  const session = await requireRole([...PENULIS], { larangBantuan: true });
  await requireFitur(session.madrasahId, "CBT_UJIAN_ONLINE");
  const jawabanId = teks(fd, "jawabanId"); const ujianId = teks(fd, "ujianId");
  const jawaban = await prisma.jawabanUjian.findFirst({ where: { id: jawabanId, pengerjaan: { ujian: { id: ujianId, madrasahId: session.madrasahId } } }, include: { pengerjaan: true } });
  if (!jawaban) gagal(`/cbt/${ujianId}`, "Jawaban tidak ditemukan.");
  const nilaiBaru = Math.max(0, Number(teks(fd, "nilai")) || 0);
  const selisih = nilaiBaru - (jawaban.nilai ?? 0);
  await prisma.$transaction([
    prisma.jawabanUjian.update({ where: { id: jawabanId }, data: { nilai: nilaiBaru } }),
    prisma.pengerjaanUjian.update({ where: { id: jawaban.pengerjaanId }, data: { totalNilai: (jawaban.pengerjaan.totalNilai ?? 0) + selisih } }),
  ]);
  selesai(`/cbt/${ujianId}`, "Nilai esai disimpan.");
}

export async function buatKelasOnline(fd: FormData) {
  const session = await requireRole([...PENULIS], { larangBantuan: true });
  await requireFitur(session.madrasahId, "LMS_KELAS_ONLINE");
  const kelas = await prisma.kelasOnline.create({ data: { madrasahId: session.madrasahId, mataPelajaranId: teks(fd, "mataPelajaranId"), rombelId: teks(fd, "rombelId"), guruId: await guruId(session), dibuatOlehId: session.userId, judul: teks(fd, "judul"), deskripsi: opsional(fd, "deskripsi") } });
  selesai(`/lms/${kelas.id}`, "Kelas online dibuat.");
}
export async function tambahMateri(fd: FormData) {
  const session = await requireRole([...PENULIS], { larangBantuan: true });
  await requireFitur(session.madrasahId, "LMS_KELAS_ONLINE");
  const kelasId = teks(fd, "kelasId");
  const kelas = await prisma.kelasOnline.findFirst({ where: { id: kelasId, madrasahId: session.madrasahId } });
  if (!kelas) gagal("/lms", "Kelas tidak ditemukan.");
  const berkasId = await unggahOpsional(fd, session, "MATERI_LMS", `/lms/${kelasId}`);
  await prisma.materiLms.create({ data: { kelasOnlineId: kelasId, judul: teks(fd, "judul"), isi: teks(fd, "isi"), tautan: opsional(fd, "tautan"), berkasId } });
  selesai(`/lms/${kelasId}`, "Materi ditambahkan.");
}
export async function tambahTugas(fd: FormData) {
  const session = await requireRole([...PENULIS], { larangBantuan: true });
  await requireFitur(session.madrasahId, "LMS_KELAS_ONLINE");
  const kelasId = teks(fd, "kelasId");
  const kelas = await prisma.kelasOnline.findFirst({ where: { id: kelasId, madrasahId: session.madrasahId } });
  if (!kelas) gagal("/lms", "Kelas tidak ditemukan.");
  await prisma.tugasLms.create({ data: { kelasOnlineId: kelasId, judul: teks(fd, "judul"), deskripsi: teks(fd, "deskripsi"), tenggatAt: new Date(teks(fd, "tenggatAt")), poinMaks: Math.max(1, Number(teks(fd, "poinMaks")) || 100) } });
  selesai(`/lms/${kelasId}`, "Tugas ditambahkan.");
}
export async function tambahPengumumanKelas(fd: FormData) {
  const session = await requireRole([...PENULIS], { larangBantuan: true });
  await requireFitur(session.madrasahId, "LMS_KELAS_ONLINE");
  const kelasId = teks(fd, "kelasId");
  await prisma.pengumumanKelas.create({ data: { kelasOnlineId: kelasId, judul: teks(fd, "judul"), isi: teks(fd, "isi") } });
  selesai(`/lms/${kelasId}`, "Pengumuman kelas ditambahkan.");
}
export async function kumpulkanTugas(fd: FormData) {
  const session = await requireRole(["SISWA"], { larangBantuan: true });
  await requireFitur(session.madrasahId, "LMS_KELAS_ONLINE");
  const tugasId = teks(fd, "tugasId"); const kelasId = teks(fd, "kelasId");
  const tugas = await prisma.tugasLms.findFirst({ where: { id: tugasId, kelasOnline: { id: kelasId, madrasahId: session.madrasahId } }, include: { kelasOnline: true } });
  if (!tugas) gagal(`/lms/${kelasId}`, "Tugas tidak ditemukan.");
  const siswaIds = await siswaIdsPortal(session);
  const penempatan = await prisma.penempatanSiswa.findFirst({ where: { siswaId: { in: siswaIds }, rombelId: tugas.kelasOnline.rombelId } });
  if (!penempatan) gagal(`/lms/${kelasId}`, "Kamu bukan peserta kelas ini.");
  const berkasId = await unggahOpsional(fd, session, "TUGAS_LMS", `/lms/${kelasId}`);
  await prisma.pengumpulanTugas.upsert({ where: { tugasId_siswaId: { tugasId, siswaId: penempatan.siswaId } }, update: { isi: opsional(fd, "isi"), tautan: opsional(fd, "tautan"), ...(berkasId ? { berkasId } : {}) }, create: { tugasId, siswaId: penempatan.siswaId, isi: opsional(fd, "isi"), tautan: opsional(fd, "tautan"), berkasId } });
  selesai(`/lms/${kelasId}`, "Tugas dikumpulkan.");
}
export async function nilaiTugas(fd: FormData) {
  const session = await requireRole([...PENULIS], { larangBantuan: true });
  await requireFitur(session.madrasahId, "LMS_KELAS_ONLINE");
  const kelasId = teks(fd, "kelasId");
  const pengumpulan = await prisma.pengumpulanTugas.findFirst({ where: { id: teks(fd, "pengumpulanId"), tugas: { kelasOnline: { id: kelasId, madrasahId: session.madrasahId } } } });
  if (!pengumpulan) gagal(`/lms/${kelasId}`, "Pengumpulan tidak ditemukan.");
  await prisma.pengumpulanTugas.update({ where: { id: pengumpulan.id }, data: { nilai: Math.max(0, Number(teks(fd, "nilai")) || 0), feedback: opsional(fd, "feedback") } });
  selesai(`/lms/${kelasId}`, "Nilai dan feedback tugas disimpan.");
}
