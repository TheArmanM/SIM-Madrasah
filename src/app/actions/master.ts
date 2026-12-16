"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";
import { normalisasiNomorWhatsApp } from "@/lib/whatsapp";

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


/** Nomor WA opsional dari form: kosong = null, terisi wajib valid. */
function nomorWhatsAppForm(
  formData: FormData,
  key: string,
  path: string,
): string | null {
  const mentah = teks(formData, key);
  if (!mentah) return null;
  const nomor = normalisasiNomorWhatsApp(mentah);
  if (!nomor) {
    gagal(path, "Nomor WhatsApp tidak valid. Gunakan format 08... atau +62 8...");
  }
  return nomor;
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

export async function tambahJenjang(): Promise<void> {
  await requireRole([...ROLE_TULIS]);
  // Penegakan server: jenjang hanya ditentukan Operator Platform.
  gagal(
    "/master/jenjang",
    "Jenjang diatur Operator Platform. Admin madrasah hanya mengelola tingkat dan rombel pada jenjang aktif; hubungi operator bila jenjang perlu diubah.",
  );
}

export async function tambahTingkat(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/jenjang";
  const jenjangId = teks(formData, "jenjangId");
  const nama = teks(formData, "nama");
  // Pastikan jenjang milik madrasah ini.
  const jenjang = await prisma.jenjang.findFirst({
    where: { id: jenjangId, madrasahId: session.madrasahId, deletedAt: null, isAktif: true },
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
      where: {
        id: tingkatId,
        madrasahId: session.madrasahId,
        deletedAt: null,
        jenjang: { isAktif: true, deletedAt: null },
      },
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
          tingkat: { jenjang: { isAktif: true, deletedAt: null } },
        },
      })
    : null;
  if (rombelId && !rombel) gagal(path, "Rombel tidak valid.");
  const noWhatsApp = nomorWhatsAppForm(formData, "noWhatsApp", path);
  const namaWali = teksOpsional(formData, "namaWali");
  const noWhatsAppWali = nomorWhatsAppForm(formData, "noWhatsAppWali", path);

  await jalankan(path, async () => {
    const dibuat = await prisma.$transaction(async (tx) => {
      const siswa = await tx.siswa.create({
        data: {
          madrasahId: session.madrasahId,
          nama,
          nis: teksOpsional(formData, "nis"),
          nisn: teksOpsional(formData, "nisn"),
          telepon: teksOpsional(formData, "telepon"),
          noWhatsApp,
          jenisKelamin:
            jk === "LAKI_LAKI" || jk === "PEREMPUAN" ? jk : null,
        },
      });
      if (namaWali || noWhatsAppWali) {
        await tx.waliMurid.create({
          data: {
            madrasahId: session.madrasahId,
            siswaId: siswa.id,
            nama: namaWali || `Wali ${nama}`,
            noWhatsApp: noWhatsAppWali,
            telepon: noWhatsAppWali,
          },
        });
      }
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

// ---------- Tahap akhir: edit & hapus (soft delete) master ----------

function tanggalOpsionalMaster(fd: FormData, k: string, path: string): Date | null {
  const v = teks(fd, k);
  if (!v) return null;
  const d = new Date(`${v}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) gagal(path, "Tanggal tidak valid.");
  return d;
}

function konfirmasiHapus(fd: FormData, path: string): void {
  if (fd.get("konfirmasi") !== "on") {
    gagal(path, "Centang konfirmasi terlebih dahulu untuk menghapus data.");
  }
}

export async function ubahSiswa(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/siswa";
  const id = teks(formData, "id");
  const nama = teks(formData, "nama");
  if (!nama) gagal(path, "Nama siswa wajib diisi.");
  const jk = teks(formData, "jenisKelamin");
  const status = teks(formData, "status");
  const siswa = await prisma.siswa.findFirst({
    where: { id, madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!siswa) gagal(path, "Data siswa tidak ditemukan.");
  const noWhatsApp = nomorWhatsAppForm(formData, "noWhatsApp", path);
  const namaWali = teksOpsional(formData, "namaWali");
  const noWhatsAppWali = nomorWhatsAppForm(formData, "noWhatsAppWali", path);
  await jalankan(path, async () => {
    await prisma.siswa.update({
      where: { id: siswa.id },
      data: {
        nama,
        nis: teksOpsional(formData, "nis"),
        nisn: teksOpsional(formData, "nisn"),
        telepon: teksOpsional(formData, "telepon"),
        noWhatsApp,
        alamat: teksOpsional(formData, "alamat"),
        tanggalLahir: tanggalOpsionalMaster(formData, "tanggalLahir", path),
        jenisKelamin: jk === "LAKI_LAKI" || jk === "PEREMPUAN" ? jk : null,
        status: (["AKTIF", "CUTI", "PINDAH", "LULUS", "KELUAR"].includes(status)
          ? status
          : siswa.status) as typeof siswa.status,
      },
    });
    const waliAda = await prisma.waliMurid.findFirst({
      where: { madrasahId: session.madrasahId, siswaId: siswa.id, deletedAt: null },
      orderBy: { createdAt: "asc" },
    });
    if (waliAda) {
      await prisma.waliMurid.update({
        where: { id: waliAda.id },
        data: {
          noWhatsApp: noWhatsAppWali,
          ...(namaWali ? { nama: namaWali } : {}),
        },
      });
    } else if (namaWali || noWhatsAppWali) {
      await prisma.waliMurid.create({
        data: {
          madrasahId: session.madrasahId,
          siswaId: siswa.id,
          nama: namaWali || `Wali ${nama}`,
          noWhatsApp: noWhatsAppWali,
          telepon: noWhatsAppWali,
        },
      });
    }
    await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "UBAH", entitas: "Siswa", entitasId: siswa.id, detail: { nama } });
  });
}

export async function hapusSiswa(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/siswa";
  konfirmasiHapus(formData, path);
  const siswa = await prisma.siswa.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!siswa) gagal(path, "Data siswa tidak ditemukan.");
  await jalankan(path, async () => {
    await prisma.siswa.update({ where: { id: siswa.id }, data: { deletedAt: new Date() } });
    await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "HAPUS", entitas: "Siswa", entitasId: siswa.id, detail: { nama: siswa.nama } });
  });
}

export async function ubahGuru(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/guru";
  const nama = teks(formData, "nama");
  if (!nama) gagal(path, "Nama guru wajib diisi.");
  const jk = teks(formData, "jenisKelamin");
  const guru = await prisma.guru.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!guru) gagal(path, "Data guru tidak ditemukan.");
  await jalankan(path, async () => {
    await prisma.guru.update({
      where: { id: guru.id },
      data: {
        nama,
        nip: teksOpsional(formData, "nip"),
        email: teksOpsional(formData, "email"),
        telepon: teksOpsional(formData, "telepon"),
        alamat: teksOpsional(formData, "alamat"),
        tanggalLahir: tanggalOpsionalMaster(formData, "tanggalLahir", path),
        jenisKelamin: jk === "LAKI_LAKI" || jk === "PEREMPUAN" ? jk : null,
        isAktif: formData.get("isAktif") === "on",
      },
    });
    await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "UBAH", entitas: "Guru", entitasId: guru.id, detail: { nama } });
  });
}

export async function hapusGuru(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/guru";
  konfirmasiHapus(formData, path);
  const guru = await prisma.guru.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!guru) gagal(path, "Data guru tidak ditemukan.");
  await jalankan(path, async () => {
    await prisma.guru.update({ where: { id: guru.id }, data: { deletedAt: new Date(), isAktif: false } });
    await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "HAPUS", entitas: "Guru", entitasId: guru.id, detail: { nama: guru.nama } });
  });
}

export async function ubahRombel(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/jenjang";
  const nama = teks(formData, "nama");
  if (!nama) gagal(path, "Nama rombel wajib diisi.");
  const rombel = await prisma.rombel.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!rombel) gagal(path, "Rombel tidak ditemukan.");
  const [tingkat, tahunAjaran, waliKelas] = await Promise.all([
    prisma.tingkat.findFirst({ where: { id: teks(formData, "tingkatId"), madrasahId: session.madrasahId, deletedAt: null, jenjang: { isAktif: true, deletedAt: null } } }),
    prisma.tahunAjaran.findFirst({ where: { id: teks(formData, "tahunAjaranId"), madrasahId: session.madrasahId, deletedAt: null } }),
    teksOpsional(formData, "waliKelasId")
      ? prisma.guru.findFirst({ where: { id: teks(formData, "waliKelasId"), madrasahId: session.madrasahId, deletedAt: null } })
      : Promise.resolve(null),
  ]);
  if (!tingkat || !tahunAjaran) gagal(path, "Tingkat atau tahun ajaran tidak valid.");
  if (teksOpsional(formData, "waliKelasId") && !waliKelas) gagal(path, "Wali kelas tidak valid.");
  const kapasitas = Number(teks(formData, "kapasitas"));
  await jalankan(path, async () => {
    await prisma.rombel.update({
      where: { id: rombel.id },
      data: {
        nama,
        tingkatId: tingkat.id,
        tahunAjaranId: tahunAjaran.id,
        waliKelasId: waliKelas?.id ?? null,
        kapasitas: kapasitas > 0 ? kapasitas : null,
      },
    });
    await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "UBAH", entitas: "Rombel", entitasId: rombel.id, detail: { nama } });
  });
}

export async function hapusRombel(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/jenjang";
  konfirmasiHapus(formData, path);
  const rombel = await prisma.rombel.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!rombel) gagal(path, "Rombel tidak ditemukan.");
  const siswaAktif = await prisma.penempatanSiswa.count({
    where: {
      madrasahId: session.madrasahId,
      rombelId: rombel.id,
      siswa: { deletedAt: null, status: "AKTIF" },
    },
  });
  if (siswaAktif > 0) {
    gagal(path, `Rombel ${rombel.nama} masih berisi ${siswaAktif} siswa aktif. Pindahkan siswa terlebih dahulu sebelum menghapus rombel.`);
  }
  await jalankan(path, async () => {
    await prisma.rombel.update({ where: { id: rombel.id }, data: { deletedAt: new Date() } });
    await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "HAPUS", entitas: "Rombel", entitasId: rombel.id, detail: { nama: rombel.nama } });
  });
}

export async function ubahMataPelajaran(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/mata-pelajaran";
  const kode = teks(formData, "kode");
  const nama = teks(formData, "nama");
  if (!kode || !nama) gagal(path, "Kode dan nama mata pelajaran wajib diisi.");
  const mapel = await prisma.mataPelajaran.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!mapel) gagal(path, "Mata pelajaran tidak ditemukan.");
  await jalankan(path, async () => {
    await prisma.mataPelajaran.update({
      where: { id: mapel.id },
      data: { kode, nama, kelompok: teksOpsional(formData, "kelompok") },
    });
    await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "UBAH", entitas: "MataPelajaran", entitasId: mapel.id, detail: { kode, nama } });
  });
}

export async function hapusMataPelajaran(formData: FormData): Promise<void> {
  const session = await requireRole([...ROLE_TULIS]);
  const path = "/master/mata-pelajaran";
  konfirmasiHapus(formData, path);
  const mapel = await prisma.mataPelajaran.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!mapel) gagal(path, "Mata pelajaran tidak ditemukan.");
  await jalankan(path, async () => {
    await prisma.mataPelajaran.update({ where: { id: mapel.id }, data: { deletedAt: new Date() } });
    await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "HAPUS", entitas: "MataPelajaran", entitasId: mapel.id, detail: { kode: mapel.kode, nama: mapel.nama } });
  });
}
