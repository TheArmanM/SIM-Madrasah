"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import type { Hari, JenisAgenda, Role, StatusAbsensi } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";
import {
  ambilGuruScope,
  parsePasanganForm,
  scopeBolehPasangan,
  scopeBolehRombel,
  scopeGuruIdUntukPasangan,
} from "@/lib/guru-scope";
import {
  HARI_LABEL,
  HARI_LIST,
  JENIS_AGENDA_LIST,
  STATUS_ABSENSI_LIST,
  jamKeMenit,
  menitKeJam,
  parseTanggal,
} from "@/lib/kegiatan";

// Tahap 2: admin & tata usaha boleh semua tulis; guru boleh absensi
// siswa dan jurnal mengajar. madrasahId selalu dari sesi.
const ROLE_TULIS: Role[] = ["ADMIN_MADRASAH", "TATA_USAHA"];
const ROLE_GURU: Role[] = ["ADMIN_MADRASAH", "TATA_USAHA", "GURU"];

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

async function konteksAktif(madrasahId: string) {
  const [tahunAjaran, semester] = await Promise.all([
    prisma.tahunAjaran.findFirst({
      where: { madrasahId, isAktif: true, deletedAt: null },
    }),
    prisma.semester.findFirst({
      where: { madrasahId, isAktif: true, deletedAt: null },
    }),
  ]);
  return { tahunAjaran, semester };
}

export async function tambahRuang(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const path = "/jadwal";
  const nama = teks(formData, "nama");
  if (!nama) gagal(path, "Nama ruang wajib diisi.");
  const kapasitas = Number(teks(formData, "kapasitas"));
  try {
    await prisma.ruang.create({
      data: {
        madrasahId: session.madrasahId,
        nama,
        kapasitas: kapasitas > 0 ? kapasitas : null,
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      gagal(path, `Ruang "${nama}" sudah ada di madrasah ini.`);
    }
    throw e;
  }
  selesai(path, `Ruang "${nama}" ditambahkan.`);
}

export async function tambahJadwal(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const path = "/jadwal";
  const madrasahId = session.madrasahId;
  const rombelId = teks(formData, "rombelId");
  const mataPelajaranId = teks(formData, "mataPelajaranId");
  const guruId = teks(formData, "guruId");
  const ruangId = teksOpsional(formData, "ruangId");
  const hari = teks(formData, "hari") as Hari;
  const jamMulaiMenit = jamKeMenit(teks(formData, "jamMulai"));
  const jamSelesaiMenit = jamKeMenit(teks(formData, "jamSelesai"));

  if (!HARI_LIST.includes(hari)) gagal(path, "Hari tidak valid.");
  if (jamMulaiMenit === null || jamSelesaiMenit === null) {
    gagal(path, "Jam mulai dan jam selesai wajib diisi.");
  }
  if (jamSelesaiMenit <= jamMulaiMenit) {
    gagal(path, "Jam selesai harus setelah jam mulai.");
  }

  const { tahunAjaran, semester } = await konteksAktif(madrasahId);
  if (!tahunAjaran || !semester) {
    gagal(
      path,
      "Tahun ajaran/semester aktif belum diatur. Atur dulu di menu Tahun Ajaran.",
    );
  }

  const [rombel, mapel, guru, ruang] = await Promise.all([
    prisma.rombel.findFirst({
      where: { id: rombelId, madrasahId, deletedAt: null },
    }),
    prisma.mataPelajaran.findFirst({
      where: { id: mataPelajaranId, madrasahId, deletedAt: null },
    }),
    prisma.guru.findFirst({
      where: { id: guruId, madrasahId, deletedAt: null, isAktif: true },
    }),
    ruangId
      ? prisma.ruang.findFirst({
          where: { id: ruangId, madrasahId, deletedAt: null },
        })
      : Promise.resolve(null),
  ]);
  if (!rombel || !mapel || !guru || (ruangId && !ruang)) {
    gagal(path, "Rombel, mata pelajaran, guru, atau ruang tidak valid.");
  }
  if (rombel.tahunAjaranId !== tahunAjaran.id) {
    gagal(path, "Rombel tersebut bukan rombel tahun ajaran aktif.");
  }

  // Deteksi bentrok: rombel/guru/ruang sama, hari sama, semester sama,
  // rentang jam tumpang tindih.
  const bentrok = await prisma.jadwalPelajaran.findFirst({
    where: {
      madrasahId,
      tahunAjaranId: tahunAjaran.id,
      semesterId: semester.id,
      hari,
      jamMulaiMenit: { lt: jamSelesaiMenit },
      jamSelesaiMenit: { gt: jamMulaiMenit },
      OR: [
        { rombelId: rombel.id },
        { guruId: guru.id },
        ...(ruang ? [{ ruangId: ruang.id }] : []),
      ],
    },
    include: { rombel: true, guru: true, ruang: true, mataPelajaran: true },
  });
  if (bentrok) {
    const sebab =
      bentrok.rombelId === rombel.id
        ? `rombel ${rombel.nama}`
        : bentrok.guruId === guru.id
          ? `guru ${guru.nama}`
          : `ruang ${ruang?.nama ?? ""}`;
    gagal(
      path,
      `Bentrok: ${sebab} sudah ada jadwal ${bentrok.mataPelajaran.nama} (${bentrok.rombel.nama}, ${bentrok.guru.nama}) hari ${HARI_LABEL[hari]} pukul ${menitKeJam(bentrok.jamMulaiMenit)}–${menitKeJam(bentrok.jamSelesaiMenit)}.`,
    );
  }

  const dibuat = await prisma.jadwalPelajaran.create({
    data: {
      madrasahId,
      tahunAjaranId: tahunAjaran.id,
      semesterId: semester.id,
      rombelId: rombel.id,
      mataPelajaranId: mapel.id,
      guruId: guru.id,
      ruangId: ruang?.id ?? null,
      hari,
      jamMulaiMenit,
      jamSelesaiMenit,
    },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "BUAT",
    entitas: "JadwalPelajaran",
    entitasId: dibuat.id,
    detail: { hari, rombel: rombel.nama, mapel: mapel.nama },
  });
  selesai(
    `${path}?rombelId=${rombel.id}`,
    `Jadwal ${mapel.nama} untuk ${rombel.nama} hari ${HARI_LABEL[hari]} ditambahkan.`,
  );
}

function statusValid(nilai: string): StatusAbsensi {
  return STATUS_ABSENSI_LIST.includes(nilai as StatusAbsensi)
    ? (nilai as StatusAbsensi)
    : "HADIR";
}

export async function simpanAbsensiSiswa(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_GURU);
  const madrasahId = session.madrasahId;
  const tanggalStr = teks(formData, "tanggal");
  const rombelId = teks(formData, "rombelId");
  const path = `/absensi/siswa?tanggal=${tanggalStr}&rombelId=${rombelId}`;
  const tanggal = parseTanggal(tanggalStr);
  if (!tanggal) gagal("/absensi/siswa", "Tanggal tidak valid.");

  const rombel = await prisma.rombel.findFirst({
    where: { id: rombelId, madrasahId, deletedAt: null },
  });
  if (!rombel) gagal("/absensi/siswa", "Rombel tidak valid.");
  // Guru hanya absensi rombel ampuan/wali kelasnya.
  const scope = await ambilGuruScope(session);
  if (!scopeBolehRombel(scope, rombel.id)) {
    gagal("/absensi/siswa", "Rombel ini bukan rombel ampuan/wali kelasmu. Hubungi Admin bila pengaturan pengampu belum sesuai.");
  }

  const penempatan = await prisma.penempatanSiswa.findMany({
    where: {
      madrasahId,
      rombelId: rombel.id,
      tahunAjaranId: rombel.tahunAjaranId,
      siswa: { deletedAt: null, status: "AKTIF" },
    },
    select: { siswaId: true },
  });
  if (penempatan.length === 0) {
    gagal(path, "Belum ada siswa aktif di rombel ini.");
  }

  await prisma.$transaction(
    penempatan.map((p) => {
      const status = statusValid(teks(formData, `status_${p.siswaId}`));
      const keterangan = teksOpsional(formData, `keterangan_${p.siswaId}`);
      return prisma.absensiSiswa.upsert({
        where: {
          madrasahId_siswaId_tanggal: {
            madrasahId,
            siswaId: p.siswaId,
            tanggal,
          },
        },
        update: { status, keterangan, dicatatOlehId: session.userId },
        create: {
          madrasahId,
          siswaId: p.siswaId,
          tanggal,
          status,
          keterangan,
          dicatatOlehId: session.userId,
        },
      });
    }),
  );
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "SIMPAN",
    entitas: "AbsensiSiswa",
    detail: { tanggal: tanggalStr, rombel: rombel.nama, jumlah: penempatan.length },
  });
  selesai(path, `Absensi ${rombel.nama} tanggal ${tanggalStr} tersimpan (${penempatan.length} siswa).`);
}

export async function simpanAbsensiGuru(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const madrasahId = session.madrasahId;
  const tanggalStr = teks(formData, "tanggal");
  const path = `/absensi/guru?tanggal=${tanggalStr}`;
  const tanggal = parseTanggal(tanggalStr);
  if (!tanggal) gagal("/absensi/guru", "Tanggal tidak valid.");

  const guruList = await prisma.guru.findMany({
    where: { madrasahId, deletedAt: null, isAktif: true },
    select: { id: true, nama: true },
  });
  if (guruList.length === 0) gagal(path, "Belum ada guru aktif.");

  const baris = guruList.map((g) => {
    const masuk = teks(formData, `jamMasuk_${g.id}`);
    const pulang = teks(formData, `jamPulang_${g.id}`);
    return {
      guru: g,
      status: statusValid(teks(formData, `status_${g.id}`)),
      jamMasukMenit: masuk ? jamKeMenit(masuk) : null,
      jamPulangMenit: pulang ? jamKeMenit(pulang) : null,
      keterangan: teksOpsional(formData, `keterangan_${g.id}`),
    };
  });
  const salahJam = baris.find(
    (b) =>
      b.jamMasukMenit !== null &&
      b.jamPulangMenit !== null &&
      b.jamPulangMenit <= b.jamMasukMenit,
  );
  if (salahJam) {
    gagal(path, `Jam pulang ${salahJam.guru.nama} harus setelah jam masuk.`);
  }

  await prisma.$transaction(
    baris.map((b) =>
      prisma.absensiGuru.upsert({
        where: {
          madrasahId_guruId_tanggal: {
            madrasahId,
            guruId: b.guru.id,
            tanggal,
          },
        },
        update: {
          status: b.status,
          jamMasukMenit: b.jamMasukMenit,
          jamPulangMenit: b.jamPulangMenit,
          keterangan: b.keterangan,
        },
        create: {
          madrasahId,
          guruId: b.guru.id,
          tanggal,
          status: b.status,
          jamMasukMenit: b.jamMasukMenit,
          jamPulangMenit: b.jamPulangMenit,
          keterangan: b.keterangan,
        },
      }),
    ),
  );
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "SIMPAN",
    entitas: "AbsensiGuru",
    detail: { tanggal: tanggalStr, jumlah: baris.length },
  });
  selesai(path, `Absensi guru tanggal ${tanggalStr} tersimpan (${baris.length} guru).`);
}

export async function tambahJurnal(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_GURU);
  const path = "/jurnal";
  const madrasahId = session.madrasahId;
  // Form Guru mengirim pasangan rombel+mapel ampuan; form Admin/TU tetap terpisah.
  const pasangan = parsePasanganForm(teks(formData, "pasangan"));
  const rombelId = pasangan?.rombelId ?? teks(formData, "rombelId");
  const mataPelajaranId = pasangan?.mataPelajaranId ?? teks(formData, "mataPelajaranId");
  const tanggal = parseTanggal(teks(formData, "tanggal"));
  const materi = teks(formData, "materi");
  if (!tanggal) gagal(path, "Tanggal tidak valid.");
  if (!materi) gagal(path, "Materi yang diajarkan wajib diisi.");
  const scope = await ambilGuruScope(session);
  let guruId = teks(formData, "guruId");
  if (scope.terbatas) {
    if (!scopeBolehPasangan(scope, rombelId, mataPelajaranId)) {
      gagal(path, "Kelas/mata pelajaran ini bukan ampuanmu. Hubungi Admin bila pengaturan pengampu belum sesuai.");
    }
    // Jurnal guru selalu atas namanya sendiri, bukan guru lain dari form.
    guruId = scopeGuruIdUntukPasangan(scope, rombelId, mataPelajaranId) ?? "";
    if (!guruId) gagal(path, "Akunmu belum ditautkan ke data Guru. Hubungi Admin.");
  }

  const [guru, rombel, mapel] = await Promise.all([
    prisma.guru.findFirst({ where: { id: guruId, madrasahId, deletedAt: null } }),
    prisma.rombel.findFirst({ where: { id: rombelId, madrasahId, deletedAt: null } }),
    prisma.mataPelajaran.findFirst({
      where: { id: mataPelajaranId, madrasahId, deletedAt: null },
    }),
  ]);
  if (!guru || !rombel || !mapel) {
    gagal(path, "Guru, rombel, atau mata pelajaran tidak valid.");
  }

  await prisma.jurnalMengajar.create({
    data: {
      madrasahId,
      guruId: guru.id,
      rombelId: rombel.id,
      mataPelajaranId: mapel.id,
      tanggal,
      materi,
      catatan: teksOpsional(formData, "catatan"),
    },
  });
  selesai(path, "Jurnal mengajar ditambahkan.");
}

export async function tambahAgenda(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const path = "/kalender";
  const judul = teks(formData, "judul");
  const jenis = teks(formData, "jenis") as JenisAgenda;
  const tanggalMulai = parseTanggal(teks(formData, "tanggalMulai"));
  const selesaiStr = teksOpsional(formData, "tanggalSelesai");
  const tanggalSelesai = selesaiStr ? parseTanggal(selesaiStr) : null;
  if (!judul) gagal(path, "Judul agenda wajib diisi.");
  if (!JENIS_AGENDA_LIST.includes(jenis)) gagal(path, "Jenis agenda tidak valid.");
  if (!tanggalMulai) gagal(path, "Tanggal mulai tidak valid.");
  if (selesaiStr && !tanggalSelesai) gagal(path, "Tanggal selesai tidak valid.");
  if (tanggalSelesai && tanggalSelesai < tanggalMulai) {
    gagal(path, "Tanggal selesai tidak boleh sebelum tanggal mulai.");
  }

  await prisma.agendaMadrasah.create({
    data: {
      madrasahId: session.madrasahId,
      judul,
      jenis,
      tanggalMulai,
      tanggalSelesai,
      deskripsi: teksOpsional(formData, "deskripsi"),
    },
  });
  selesai(path, `Agenda "${judul}" ditambahkan.`);
}
