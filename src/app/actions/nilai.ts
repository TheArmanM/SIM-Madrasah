"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { JenisKomponenNilai, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";
import { parseTanggal } from "@/lib/kegiatan";
import { JENIS_KOMPONEN_LIST, konteksAktif } from "@/lib/nilai";
import {
  ambilGuruScope,
  parsePasanganForm,
  scopeBolehMapel,
  scopeBolehPasangan,
  scopeBolehRombelWali,
  scopeGuruIdUntukPasangan,
} from "@/lib/guru-scope";

// Tahap 3: admin, tata usaha, dan guru boleh menulis nilai/rapor;
// kenaikan kelas dibatasi admin & tata usaha. madrasahId dari sesi.
const ROLE_TULIS: Role[] = ["ADMIN_MADRASAH", "TATA_USAHA", "GURU"];
const ROLE_ADMIN: Role[] = ["ADMIN_MADRASAH", "TATA_USAHA"];

function gagal(path: string, pesan: string): never {
  const pemisah = path.includes("?") ? "&" : "?";
  redirect(`${path}${pemisah}error=${encodeURIComponent(pesan)}`);
}

function selesai(path: string, pesan: string): never {
  const pemisah = path.includes("?") ? "&" : "?";
  revalidatePath(path.split("?")[0]);
  redirect(`${path}${pemisah}sukses=${encodeURIComponent(pesan)}`);
}

function teks(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function teksOpsional(formData: FormData, key: string): string | null {
  const v = teks(formData, key);
  return v === "" ? null : v;
}

export async function aturKkm(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const madrasahId = session.madrasahId;
  const path = "/nilai";
  const mataPelajaranId = teks(formData, "mataPelajaranId");
  const kkm = Number(teks(formData, "kkm"));
  if (!Number.isInteger(kkm) || kkm < 0 || kkm > 100) {
    gagal(path, "KKM harus bilangan bulat 0–100.");
  }
  const mapel = await prisma.mataPelajaran.findFirst({
    where: { id: mataPelajaranId, madrasahId, deletedAt: null },
  });
  if (!mapel) gagal(path, "Mata pelajaran tidak valid.");
  const scopeKkm = await ambilGuruScope(session);
  if (!scopeBolehMapel(scopeKkm, mapel.id)) {
    gagal(path, "Mata pelajaran ini bukan ampuanmu. Hubungi Admin bila pengaturan pengampu belum sesuai.");
  }

  await prisma.kkmMapel.upsert({
    where: {
      madrasahId_mataPelajaranId: { madrasahId, mataPelajaranId: mapel.id },
    },
    update: { kkm },
    create: { madrasahId, mataPelajaranId: mapel.id, kkm },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "KkmMapel",
    entitasId: mapel.id,
    detail: { mapel: mapel.nama, kkm },
  });
  selesai(path, `KKM ${mapel.nama} diatur menjadi ${kkm}.`);
}

export async function buatKomponenNilai(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const madrasahId = session.madrasahId;
  const path = "/nilai";
  const pasangan = parsePasanganForm(teks(formData, "pasangan"));
  const rombelId = pasangan?.rombelId ?? teks(formData, "rombelId");
  const mataPelajaranId = pasangan?.mataPelajaranId ?? teks(formData, "mataPelajaranId");
  let guruId = teksOpsional(formData, "guruId");
  const scopeKomponen = await ambilGuruScope(session);
  if (scopeKomponen.terbatas) {
    if (!scopeBolehPasangan(scopeKomponen, rombelId, mataPelajaranId)) {
      gagal(path, "Kelas/mata pelajaran ini bukan ampuanmu. Hubungi Admin bila pengaturan pengampu belum sesuai.");
    }
    guruId = scopeGuruIdUntukPasangan(scopeKomponen, rombelId, mataPelajaranId);
  }
  const nama = teks(formData, "nama");
  const jenis = teks(formData, "jenis") as JenisKomponenNilai;
  const bobot = Number(teks(formData, "bobot"));
  const tanggalStr = teksOpsional(formData, "tanggal");

  if (!nama) gagal(path, "Nama komponen wajib diisi.");
  if (!JENIS_KOMPONEN_LIST.includes(jenis)) gagal(path, "Jenis komponen tidak valid.");
  if (!Number.isInteger(bobot) || bobot < 1 || bobot > 100) {
    gagal(path, "Bobot harus bilangan bulat 1–100 (persen).");
  }
  const tanggal = tanggalStr ? parseTanggal(tanggalStr) : null;
  if (tanggalStr && !tanggal) gagal(path, "Tanggal tidak valid.");

  const { semester } = await konteksAktif(madrasahId);
  if (!semester) {
    gagal(path, "Semester aktif belum diatur. Atur dulu di menu Tahun Ajaran.");
  }

  const [rombel, mapel, guru] = await Promise.all([
    prisma.rombel.findFirst({ where: { id: rombelId, madrasahId, deletedAt: null } }),
    prisma.mataPelajaran.findFirst({
      where: { id: mataPelajaranId, madrasahId, deletedAt: null },
    }),
    guruId
      ? prisma.guru.findFirst({
          where: { id: guruId, madrasahId, deletedAt: null, isAktif: true },
        })
      : Promise.resolve(null),
  ]);
  if (!rombel || !mapel || (guruId && !guru)) {
    gagal(path, "Rombel, mata pelajaran, atau guru tidak valid.");
  }
  if (rombel.tahunAjaranId !== semester.tahunAjaranId) {
    gagal(path, "Rombel tersebut bukan rombel tahun ajaran aktif.");
  }

  const dibuat = await prisma.komponenNilai.create({
    data: {
      madrasahId,
      semesterId: semester.id,
      rombelId: rombel.id,
      mataPelajaranId: mapel.id,
      guruId: guru?.id ?? null,
      nama,
      jenis,
      bobot,
      tanggal,
    },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "BUAT",
    entitas: "KomponenNilai",
    entitasId: dibuat.id,
    detail: { nama, mapel: mapel.nama, rombel: rombel.nama, bobot },
  });
  selesai(
    `/nilai/input?komponenId=${dibuat.id}`,
    `Komponen "${nama}" dibuat. Silakan input nilai siswa.`,
  );
}

export async function simpanNilaiSiswa(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const madrasahId = session.madrasahId;
  const komponenId = teks(formData, "komponenId");
  const path = `/nilai/input?komponenId=${komponenId}`;

  const komponen = await prisma.komponenNilai.findFirst({
    where: { id: komponenId, madrasahId },
    include: { rombel: true, mataPelajaran: true },
  });
  if (!komponen) gagal("/nilai", "Komponen nilai tidak ditemukan.");
  const scopeNilai = await ambilGuruScope(session);
  if (!scopeBolehPasangan(scopeNilai, komponen.rombelId, komponen.mataPelajaranId)) {
    gagal("/nilai", "Komponen nilai ini bukan kelas/mata pelajaran ampuanmu.");
  }

  const penempatan = await prisma.penempatanSiswa.findMany({
    where: {
      madrasahId,
      rombelId: komponen.rombelId,
      tahunAjaranId: komponen.rombel.tahunAjaranId,
      siswa: { deletedAt: null, status: "AKTIF" },
    },
    include: { siswa: true },
  });

  // Validasi semua nilai dulu sebelum menulis apa pun.
  const isian: { siswaId: string; nilai: number | null; catatan: string | null }[] = [];
  for (const p of penempatan) {
    const mentah = teks(formData, `nilai_${p.siswaId}`).replace(",", ".");
    const catatan = teksOpsional(formData, `catatan_${p.siswaId}`);
    if (mentah === "") {
      isian.push({ siswaId: p.siswaId, nilai: null, catatan });
      continue;
    }
    const nilai = Number(mentah);
    if (!Number.isFinite(nilai) || nilai < 0 || nilai > 100) {
      gagal(path, `Nilai ${p.siswa.nama} harus angka 0–100.`);
    }
    isian.push({ siswaId: p.siswaId, nilai, catatan });
  }

  await prisma.$transaction(async (tx) => {
    for (const item of isian) {
      if (item.nilai === null) {
        // Kosong = belum dinilai; hapus nilai lama bila ada.
        await tx.nilaiSiswa.deleteMany({
          where: { madrasahId, komponenNilaiId: komponen.id, siswaId: item.siswaId },
        });
      } else {
        await tx.nilaiSiswa.upsert({
          where: {
            komponenNilaiId_siswaId: {
              komponenNilaiId: komponen.id,
              siswaId: item.siswaId,
            },
          },
          update: { nilai: item.nilai, catatan: item.catatan },
          create: {
            madrasahId,
            komponenNilaiId: komponen.id,
            siswaId: item.siswaId,
            nilai: item.nilai,
            catatan: item.catatan,
          },
        });
      }
    }
  });

  const terisi = isian.filter((i) => i.nilai !== null).length;
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "NilaiSiswa",
    entitasId: komponen.id,
    detail: {
      komponen: komponen.nama,
      mapel: komponen.mataPelajaran.nama,
      rombel: komponen.rombel.nama,
      terisi,
      total: isian.length,
    },
  });
  selesai(path, `Nilai tersimpan: ${terisi} dari ${isian.length} siswa terisi.`);
}

export async function simpanSikapRapor(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const madrasahId = session.madrasahId;
  const siswaId = teks(formData, "siswaId");
  const rombelId = teks(formData, "rombelId");
  const path = `/rapor?rombelId=${rombelId}&siswaId=${siswaId}`;

  const predikatSikap = teksOpsional(formData, "predikatSikap");
  if (predikatSikap && !["A", "B", "C", "D"].includes(predikatSikap.toUpperCase())) {
    gagal(path, "Predikat sikap harus A, B, C, atau D.");
  }

  const { semester } = await konteksAktif(madrasahId);
  if (!semester) {
    gagal(path, "Semester aktif belum diatur. Atur dulu di menu Tahun Ajaran.");
  }
  const siswa = await prisma.siswa.findFirst({
    where: { id: siswaId, madrasahId, deletedAt: null },
  });
  if (!siswa) gagal("/rapor", "Siswa tidak ditemukan.");
  const scopeRapor = await ambilGuruScope(session);
  if (scopeRapor.terbatas) {
    // Sikap & catatan wali hanya diisi wali kelas rombel siswa tersebut.
    if (!scopeBolehRombelWali(scopeRapor, rombelId)) {
      gagal(path, "Sikap dan catatan wali hanya dapat diisi wali kelas rombel ini.");
    }
    const penempatanSiswa = await prisma.penempatanSiswa.findFirst({
      where: {
        madrasahId,
        siswaId: siswa.id,
        rombelId,
        ...(scopeRapor.tahunAjaranId ? { tahunAjaranId: scopeRapor.tahunAjaranId } : {}),
      },
      select: { id: true },
    });
    if (!penempatanSiswa) gagal("/rapor", "Siswa ini bukan siswa rombel wali kelasmu.");
  }

  const data = {
    predikatSikap: predikatSikap?.toUpperCase() ?? null,
    deskripsiSikap: teksOpsional(formData, "deskripsiSikap"),
    ekstrakurikuler: teksOpsional(formData, "ekstrakurikuler"),
    catatanWali: teksOpsional(formData, "catatanWali"),
  };
  await prisma.sikapRapor.upsert({
    where: {
      madrasahId_siswaId_semesterId: {
        madrasahId,
        siswaId: siswa.id,
        semesterId: semester.id,
      },
    },
    update: data,
    create: { madrasahId, siswaId: siswa.id, semesterId: semester.id, ...data },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "SikapRapor",
    entitasId: siswa.id,
    detail: { siswa: siswa.nama },
  });
  selesai(path, `Sikap & catatan rapor ${siswa.nama} tersimpan.`);
}

export async function prosesKenaikanKelas(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_ADMIN);
  const madrasahId = session.madrasahId;
  const path = "/rapor/kenaikan";
  const rombelAsalId = teks(formData, "rombelAsalId");
  const rombelTujuanId = teksOpsional(formData, "rombelTujuanId");
  const tandaiLulus = formData.get("tandaiLulus") === "on";
  const konfirmasi = formData.get("konfirmasi") === "on";

  if (!konfirmasi) {
    gagal(path, "Centang konfirmasi dulu sebelum memproses kenaikan kelas.");
  }
  if (!tandaiLulus && !rombelTujuanId) {
    gagal(path, "Pilih rombel tujuan, atau centang tandai lulus.");
  }
  if (rombelTujuanId && rombelTujuanId === rombelAsalId) {
    gagal(path, "Rombel tujuan tidak boleh sama dengan rombel asal.");
  }

  const [asal, tujuan] = await Promise.all([
    prisma.rombel.findFirst({
      where: { id: rombelAsalId, madrasahId, deletedAt: null },
      include: { tahunAjaran: true },
    }),
    rombelTujuanId
      ? prisma.rombel.findFirst({
          where: { id: rombelTujuanId, madrasahId, deletedAt: null },
          include: { tahunAjaran: true },
        })
      : Promise.resolve(null),
  ]);
  if (!asal || (rombelTujuanId && !tujuan)) {
    gagal(path, "Rombel asal/tujuan tidak valid.");
  }

  const penempatan = await prisma.penempatanSiswa.findMany({
    where: {
      madrasahId,
      rombelId: asal.id,
      tahunAjaranId: asal.tahunAjaranId,
      siswa: { deletedAt: null, status: "AKTIF" },
    },
  });
  if (penempatan.length === 0) {
    gagal(path, `Tidak ada siswa aktif di rombel ${asal.nama}.`);
  }

  let diproses = 0;
  let dilewati = 0;
  await prisma.$transaction(async (tx) => {
    for (const p of penempatan) {
      if (tandaiLulus) {
        await tx.siswa.update({
          where: { id: p.siswaId },
          data: { status: "LULUS" },
        });
        diproses++;
      } else if (tujuan) {
        const sudahAda = await tx.penempatanSiswa.findUnique({
          where: {
            siswaId_tahunAjaranId: {
              siswaId: p.siswaId,
              tahunAjaranId: tujuan.tahunAjaranId,
            },
          },
        });
        if (sudahAda) {
          dilewati++;
          continue;
        }
        await tx.penempatanSiswa.create({
          data: {
            madrasahId,
            siswaId: p.siswaId,
            rombelId: tujuan.id,
            tahunAjaranId: tujuan.tahunAjaranId,
          },
        });
        diproses++;
      }
    }
  });

  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: tandaiLulus ? "LULUS" : "NAIK_KELAS",
    entitas: "Rombel",
    entitasId: asal.id,
    detail: {
      asal: asal.nama,
      tujuan: tujuan?.nama ?? null,
      diproses,
      dilewati,
    },
  });

  selesai(
    path,
    tandaiLulus
      ? `${diproses} siswa rombel ${asal.nama} ditandai lulus.`
      : `${diproses} siswa dipindahkan dari ${asal.nama} ke ${tujuan?.nama} (${tujuan?.tahunAjaran.nama})${dilewati > 0 ? `, ${dilewati} dilewati karena sudah punya penempatan di tahun ajaran tujuan` : ""}.`,
  );
}
