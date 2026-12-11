"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";

// Semua aksi master data: role dicek di server dan madrasahId selalu
// diambil dari sesi — tidak pernah dari form — agar data antar-madrasah
// tidak bisa tercampur.
const ROLE_TULIS = ["ADMIN_MADRASAH", "TATA_USAHA"] as const;

function gagal(path: string, pesan: string): never {
  redirect(`${path}?error=${encodeURIComponent(pesan)}`);
}

function teks(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function teksOpsional(formData: FormData, key: string): string | null {
  const v = teks(formData, key);
  return v === "" ? null : v;
}

async function jalankan(
  path: string,
  fn: () => Promise<void>,
): Promise<void> {
  try {
    await fn();
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      gagal(path, "Data dengan kode/nama tersebut sudah ada di madrasah ini.");
    }
    throw e;
  }
  revalidatePath(path);
  redirect(path);
}

export async function tambahTahunAjaran(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/tahun-ajaran";
  const nama = teks(formData, "nama");
  if (!nama) gagal(path, "Nama tahun ajaran wajib diisi, contoh 2026/2027.");
  const isAktif = formData.get("isAktif") === "on";
  const mulai = teksOpsional(formData, "tanggalMulai");
  const selesai = teksOpsional(formData, "tanggalSelesai");

  await jalankan(path, async () => {
    const dibuat = await prisma.$transaction(async (tx) => {
      if (isAktif) {
        await tx.tahunAjaran.updateMany({
          where: { madrasahId: session.madrasahId },
          data: { isAktif: false },
        });
        await tx.semester.updateMany({
          where: { madrasahId: session.madrasahId },
          data: { isAktif: false },
        });
      }
      const ta = await tx.tahunAjaran.create({
        data: {
          madrasahId: session.madrasahId,
          nama,
          isAktif,
          tanggalMulai: mulai ? new Date(mulai) : null,
          tanggalSelesai: selesai ? new Date(selesai) : null,
        },
      });
      await tx.semester.createMany({
        data: [
          {
            madrasahId: session.madrasahId,
            tahunAjaranId: ta.id,
            tipe: "GANJIL",
            isAktif,
          },
          {
            madrasahId: session.madrasahId,
            tahunAjaranId: ta.id,
            tipe: "GENAP",
            isAktif: false,
          },
        ],
      });
      return ta;
    });
    await catatAudit({
      madrasahId: session.madrasahId,
      userId: session.userId,
      aksi: "BUAT",
      entitas: "TahunAjaran",
      entitasId: dibuat.id,
    });
  });
}

export async function tambahJenjang(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/jenjang";
  const kode = teks(formData, "kode");
  const nama = teks(formData, "nama");
  if (!kode || !nama) gagal(path, "Kode dan nama jenjang wajib diisi.");
  await jalankan(path, async () => {
    await prisma.jenjang.create({
      data: {
        madrasahId: session.madrasahId,
        kode,
        nama,
        urutan: Number(teks(formData, "urutan")) || 0,
      },
    });
  });
}

export async function tambahTingkat(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/jenjang";
  const jenjangId = teks(formData, "jenjangId");
  const nama = teks(formData, "nama");
  // Pastikan jenjang milik madrasah ini.
  const jenjang = await prisma.jenjang.findFirst({
    where: { id: jenjangId, madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!jenjang || !nama) gagal(path, "Jenjang atau nama tingkat tidak valid.");
  await jalankan(path, async () => {
    await prisma.tingkat.create({
      data: {
        madrasahId: session.madrasahId,
        jenjangId: jenjang.id,
        nama,
        urutan: Number(teks(formData, "urutan")) || 0,
      },
    });
  });
}

export async function tambahRombel(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/jenjang";
  const tingkatId = teks(formData, "tingkatId");
  const tahunAjaranId = teks(formData, "tahunAjaranId");
  const nama = teks(formData, "nama");
  const [tingkat, tahunAjaran] = await Promise.all([
    prisma.tingkat.findFirst({
      where: { id: tingkatId, madrasahId: session.madrasahId, deletedAt: null },
    }),
    prisma.tahunAjaran.findFirst({
      where: {
        id: tahunAjaranId,
        madrasahId: session.madrasahId,
        deletedAt: null,
      },
    }),
  ]);
  if (!tingkat || !tahunAjaran || !nama) {
    gagal(path, "Tingkat, tahun ajaran, atau nama rombel tidak valid.");
  }
  const kapasitas = Number(teks(formData, "kapasitas"));
  await jalankan(path, async () => {
    await prisma.rombel.create({
      data: {
        madrasahId: session.madrasahId,
        tingkatId: tingkat.id,
        tahunAjaranId: tahunAjaran.id,
        nama,
        kapasitas: kapasitas > 0 ? kapasitas : null,
      },
    });
  });
}

export async function tambahMataPelajaran(
  formData: FormData,
): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/mata-pelajaran";
  const kode = teks(formData, "kode");
  const nama = teks(formData, "nama");
  if (!kode || !nama) gagal(path, "Kode dan nama mata pelajaran wajib diisi.");
  await jalankan(path, async () => {
    await prisma.mataPelajaran.create({
      data: {
        madrasahId: session.madrasahId,
        kode,
        nama,
        kelompok: teksOpsional(formData, "kelompok"),
      },
    });
  });
}

export async function tambahGuru(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/guru";
  const nama = teks(formData, "nama");
  if (!nama) gagal(path, "Nama guru wajib diisi.");
  const jk = teks(formData, "jenisKelamin");
  await jalankan(path, async () => {
    const dibuat = await prisma.guru.create({
      data: {
        madrasahId: session.madrasahId,
        nama,
        nip: teksOpsional(formData, "nip"),
        email: teksOpsional(formData, "email"),
        telepon: teksOpsional(formData, "telepon"),
        jenisKelamin:
          jk === "LAKI_LAKI" || jk === "PEREMPUAN" ? jk : null,
      },
    });
    await catatAudit({
      madrasahId: session.madrasahId,
      userId: session.userId,
      aksi: "BUAT",
      entitas: "Guru",
      entitasId: dibuat.id,
    });
  });
}

export async function tambahSiswa(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/siswa";
  const nama = teks(formData, "nama");
  if (!nama) gagal(path, "Nama siswa wajib diisi.");
  const jk = teks(formData, "jenisKelamin");
  const rombelId = teksOpsional(formData, "rombelId");
  const rombel = rombelId
    ? await prisma.rombel.findFirst({
        where: {
          id: rombelId,
          madrasahId: session.madrasahId,
          deletedAt: null,
        },
      })
    : null;
  if (rombelId && !rombel) gagal(path, "Rombel tidak valid.");

  await jalankan(path, async () => {
    const dibuat = await prisma.$transaction(async (tx) => {
      const siswa = await tx.siswa.create({
        data: {
          madrasahId: session.madrasahId,
          nama,
          nis: teksOpsional(formData, "nis"),
          nisn: teksOpsional(formData, "nisn"),
          telepon: teksOpsional(formData, "telepon"),
          jenisKelamin:
            jk === "LAKI_LAKI" || jk === "PEREMPUAN" ? jk : null,
        },
      });
      if (rombel) {
        await tx.penempatanSiswa.create({
          data: {
            madrasahId: session.madrasahId,
            siswaId: siswa.id,
            rombelId: rombel.id,
            tahunAjaranId: rombel.tahunAjaranId,
          },
        });
      }
      return siswa;
    });
    await catatAudit({
      madrasahId: session.madrasahId,
      userId: session.userId,
      aksi: "BUAT",
      entitas: "Siswa",
      entitasId: dibuat.id,
    });
  });
}
