"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole, ROLE_LIST } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";

// Tahap 7: pengelolaan pengguna & akun portal (admin madrasah saja).

const PATH = "/pengguna";

function gagal(pesan: string): never {
  redirect(`${PATH}?error=${encodeURIComponent(pesan)}`);
}

function selesai(pesan: string): never {
  revalidatePath(PATH);
  redirect(`${PATH}?sukses=${encodeURIComponent(pesan)}`);
}

function teks(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function teksOpsional(formData: FormData, key: string): string | null {
  const v = teks(formData, key);
  return v === "" ? null : v;
}

function isTabrakanUnik(e: unknown): boolean {
  return (
    e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"
  );
}

/**
 * Validasi tautan portal sesuai role dan kembalikan {siswaId, waliMuridId}.
 * Tautan harus milik tenant sesi dan belum dipakai akun portal lain.
 */
async function validasiTautan(params: {
  madrasahId: string;
  role: Role;
  siswaId: string | null;
  waliMuridId: string | null;
  kecualiMembershipId?: string;
  kecualiUserId?: string;
}): Promise<{ siswaId: string | null; waliMuridId: string | null }> {
  const { madrasahId, role } = params;
  if (role === "SISWA") {
    if (!params.siswaId) gagal("Role Siswa wajib ditautkan ke data siswa.");
    const siswa = await prisma.siswa.findFirst({
      where: { id: params.siswaId, madrasahId, deletedAt: null },
      include: { membership: true },
    });
    if (!siswa) gagal("Data siswa tidak ditemukan di madrasah ini.");
    if (
      siswa.membership &&
      siswa.membership.id !== params.kecualiMembershipId
    ) {
      gagal(`Siswa ${siswa.nama} sudah punya akun portal.`);
    }
    if (siswa.userId && siswa.userId !== params.kecualiUserId) {
      gagal(`Siswa ${siswa.nama} sudah tertaut ke akun lain.`);
    }
    return { siswaId: siswa.id, waliMuridId: null };
  }
  if (role === "WALI_MURID") {
    if (!params.waliMuridId) {
      gagal("Role Wali Murid wajib ditautkan ke data wali murid.");
    }
    const wali = await prisma.waliMurid.findFirst({
      where: { id: params.waliMuridId, madrasahId, deletedAt: null },
      include: { membership: true, siswa: { select: { nama: true } } },
    });
    if (!wali) gagal("Data wali murid tidak ditemukan di madrasah ini.");
    if (wali.membership && wali.membership.id !== params.kecualiMembershipId) {
      gagal(`Wali ${wali.nama} sudah punya akun portal.`);
    }
    if (wali.userId && wali.userId !== params.kecualiUserId) {
      gagal(`Wali ${wali.nama} sudah tertaut ke akun lain.`);
    }
    return { siswaId: null, waliMuridId: wali.id };
  }
  return { siswaId: null, waliMuridId: null };
}

/** Sinkronkan Siswa.userId / WaliMurid.userId dengan tautan membership. */
async function sinkronTautan(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    siswaId: string | null;
    waliMuridId: string | null;
    siswaIdLama?: string | null;
    waliMuridIdLama?: string | null;
  },
): Promise<void> {
  if (params.siswaIdLama && params.siswaIdLama !== params.siswaId) {
    await tx.siswa.updateMany({
      where: { id: params.siswaIdLama, userId: params.userId },
      data: { userId: null },
    });
  }
  if (params.waliMuridIdLama && params.waliMuridIdLama !== params.waliMuridId) {
    await tx.waliMurid.updateMany({
      where: { id: params.waliMuridIdLama, userId: params.userId },
      data: { userId: null },
    });
  }
  if (params.siswaId) {
    await tx.siswa.update({
      where: { id: params.siswaId },
      data: { userId: params.userId },
    });
  }
  if (params.waliMuridId) {
    await tx.waliMurid.update({
      where: { id: params.waliMuridId },
      data: { userId: params.userId },
    });
  }
}

export async function buatPengguna(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], { larangBantuan: true });
  const madrasahId = session.madrasahId;
  const nama = teks(formData, "nama");
  const email = teks(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = teks(formData, "role") as Role;

  if (!nama) gagal("Nama pengguna wajib diisi.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) gagal("Alamat email tidak valid.");
  if (password.length < 8) gagal("Kata sandi awal minimal 8 karakter.");
  if (!ROLE_LIST.includes(role)) gagal("Role tidak valid.");
  const penggunaAda = await prisma.user.findUnique({ where: { email } });
  if (penggunaAda) {
    const sudahAnggota = await prisma.membership.findFirst({
      where: { userId: penggunaAda.id, madrasahId },
    });
    if (sudahAnggota) {
      gagal(`Email ${email} sudah menjadi anggota madrasah ini.`);
    }
  }

  const tautan = await validasiTautan({
    madrasahId,
    role,
    siswaId: teksOpsional(formData, "siswaId"),
    waliMuridId: teksOpsional(formData, "waliMuridId"),
  });

  const passwordHash = await bcrypt.hash(password, 10);
  let userId = "";
  try {
    await prisma.$transaction(async (tx) => {
      const user =
        penggunaAda ??
        (await tx.user.create({
          data: { email, nama, passwordHash },
        }));
      userId = user.id;
      await tx.membership.create({
        data: { userId: user.id, madrasahId, role, ...tautan },
      });
      await sinkronTautan(tx, { userId: user.id, ...tautan });
    });
  } catch (e) {
    if (isTabrakanUnik(e)) {
      gagal("Email atau tautan portal sudah dipakai akun lain.");
    }
    throw e;
  }

  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "BUAT",
    entitas: "Membership",
    detail: { email, nama, role, ...tautan, penggunaBaruId: userId },
  });
  selesai(
    penggunaAda
      ? `Pengguna yang sudah terdaftar (${email}) ditambahkan ke madrasah ini dengan role ${role}. Kata sandi lamanya tetap berlaku.`
      : `Pengguna ${nama} (${email}) dibuat dengan role ${role}.`,
  );
}

export async function ubahPengguna(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], { larangBantuan: true });
  const madrasahId = session.madrasahId;
  const membershipId = teks(formData, "membershipId");
  const role = teks(formData, "role") as Role;
  if (!ROLE_LIST.includes(role)) gagal("Role tidak valid.");

  const membership = await prisma.membership.findFirst({
    where: { id: membershipId, madrasahId },
    include: { user: { select: { nama: true, email: true } } },
  });
  if (!membership) gagal("Pengguna tidak ditemukan di madrasah ini.");
  if (membership.userId === session.userId && role !== membership.role) {
    gagal("Anda tidak dapat mengubah role akun Anda sendiri.");
  }

  const tautan = await validasiTautan({
    madrasahId,
    role,
    siswaId: teksOpsional(formData, "siswaId") ?? membership.siswaId,
    waliMuridId: teksOpsional(formData, "waliMuridId") ?? membership.waliMuridId,
    kecualiMembershipId: membership.id,
    kecualiUserId: membership.userId,
  });

  try {
    await prisma.$transaction(async (tx) => {
      await tx.membership.update({
        where: { id: membership.id },
        data: { role, ...tautan },
      });
      await sinkronTautan(tx, {
        userId: membership.userId,
        ...tautan,
        siswaIdLama: membership.siswaId,
        waliMuridIdLama: membership.waliMuridId,
      });
    });
  } catch (e) {
    if (isTabrakanUnik(e)) {
      gagal("Tautan portal sudah dipakai akun lain, atau pengguna sudah punya role tersebut.");
    }
    throw e;
  }

  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "Membership",
    entitasId: membership.id,
    detail: {
      email: membership.user.email,
      roleDari: membership.role,
      roleKe: role,
      ...tautan,
    },
  });
  selesai(`Pengguna ${membership.user.nama} diperbarui.`);
}

export async function toggleAktifPengguna(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], { larangBantuan: true });
  const madrasahId = session.madrasahId;
  const membershipId = teks(formData, "membershipId");

  const membership = await prisma.membership.findFirst({
    where: { id: membershipId, madrasahId },
    include: { user: { select: { nama: true, email: true } } },
  });
  if (!membership) gagal("Pengguna tidak ditemukan di madrasah ini.");
  if (membership.userId === session.userId) {
    gagal("Anda tidak dapat menonaktifkan akun Anda sendiri.");
  }

  const isAktif = !membership.isAktif;
  await prisma.membership.update({
    where: { id: membership.id },
    data: { isAktif },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "Membership",
    entitasId: membership.id,
    detail: { email: membership.user.email, isAktif },
  });
  selesai(
    `Pengguna ${membership.user.nama} ${isAktif ? "diaktifkan" : "dinonaktifkan"}.`,
  );
}

/**
 * Tautkan anak tambahan ke akun wali yang sudah ada (wali dengan beberapa
 * anak: satu WaliMurid per anak, semuanya menunjuk user yang sama).
 */
export async function tautkanAnakWali(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], { larangBantuan: true });
  const madrasahId = session.madrasahId;
  const membershipId = teks(formData, "membershipId");
  const waliMuridId = teks(formData, "waliMuridId");
  if (!waliMuridId) gagal("Pilih data wali murid anak tambahan.");

  const membership = await prisma.membership.findFirst({
    where: { id: membershipId, madrasahId, role: "WALI_MURID" },
    include: { user: { select: { nama: true, email: true } } },
  });
  if (!membership) gagal("Akun wali murid tidak ditemukan.");
  const wali = await prisma.waliMurid.findFirst({
    where: { id: waliMuridId, madrasahId, deletedAt: null },
    include: { siswa: { select: { nama: true } }, membership: true },
  });
  if (!wali) gagal("Data wali murid tidak ditemukan di madrasah ini.");
  if (wali.userId && wali.userId !== membership.userId) {
    gagal(`Wali ${wali.nama} sudah tertaut ke akun lain.`);
  }
  if (wali.membership && wali.membership.id !== membership.id) {
    gagal(`Wali ${wali.nama} sudah punya akun portal sendiri.`);
  }

  await prisma.waliMurid.update({
    where: { id: wali.id },
    data: { userId: membership.userId },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "WaliMurid",
    entitasId: wali.id,
    detail: { email: membership.user.email, siswa: wali.siswa.nama },
  });
  selesai(
    `Anak ${wali.siswa.nama} ditautkan ke akun wali ${membership.user.nama}.`,
  );
}

/** Admin mereset kata sandi pengguna lain (bukan diri sendiri). */
export async function resetKataSandiPengguna(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], { larangBantuan: true });
  const membershipId = teks(formData, "membershipId");
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) gagal("Kata sandi baru minimal 8 karakter.");

  const membership = await prisma.membership.findFirst({
    where: { id: membershipId, madrasahId: session.madrasahId },
    include: { user: { select: { nama: true, email: true } } },
  });
  if (!membership) gagal("Pengguna tidak ditemukan di madrasah ini.");
  if (membership.userId === session.userId) {
    gagal("Untuk akun Anda sendiri, ganti kata sandi lewat menu Akun Saya.");
  }

  await prisma.user.update({
    where: { id: membership.userId },
    data: { passwordHash: await bcrypt.hash(password, 10) },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "User",
    entitasId: membership.userId,
    detail: { resetKataSandi: membership.user.email },
  });
  selesai(
    `Kata sandi ${membership.user.nama} (${membership.user.email}) direset. Sampaikan kata sandi baru secara aman.`,
  );
}
