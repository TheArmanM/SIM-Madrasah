import type { Role, TargetPengumuman } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Tahap 7: notifikasi dalam aplikasi & pengumuman.

export const TARGET_LIST: TargetPengumuman[] = ["SEMUA", "GURU", "SISWA", "WALI"];

export const TARGET_LABEL: Record<TargetPengumuman, string> = {
  SEMUA: "Semua",
  GURU: "Guru",
  SISWA: "Siswa",
  WALI: "Wali Murid",
};

export const ROLE_PORTAL: Role[] = ["SISWA", "WALI_MURID"];
export const ROLE_BUAT_PENGUMUMAN: Role[] = [
  "ADMIN_MADRASAH",
  "TATA_USAHA",
  "KEPALA_MADRASAH",
];

const SEMUA_ROLE: Role[] = [
  "ADMIN_MADRASAH",
  "KEPALA_MADRASAH",
  "GURU",
  "TATA_USAHA",
  "BENDAHARA",
  "PUSTAKAWAN",
  "SISWA",
  "WALI_MURID",
];

/** Role penerima untuk target pengumuman. */
export function roleUntukTarget(target: TargetPengumuman): Role[] {
  switch (target) {
    case "GURU":
      return ["GURU"];
    case "SISWA":
      return ["SISWA"];
    case "WALI":
      return ["WALI_MURID"];
    default:
      return SEMUA_ROLE;
  }
}

/** Target pengumuman yang boleh dilihat role tertentu. */
export function targetUntukRole(role: Role): TargetPengumuman[] {
  const target: TargetPengumuman[] = ["SEMUA"];
  if (role === "GURU") target.push("GURU");
  if (role === "SISWA") target.push("SISWA");
  if (role === "WALI_MURID") target.push("WALI");
  return target;
}

export interface IsiNotifikasi {
  judul: string;
  isi: string;
  tautan?: string;
}

/**
 * Kirim notifikasi ke daftar user (dedupe). Kegagalan notifikasi tidak
 * boleh menggagalkan aksi utama (pembayaran, pengumuman, PPDB).
 */
export async function kirimNotifikasi(params: {
  madrasahId: string;
  userIds: string[];
  kecualiUserId?: string;
  notifikasi: IsiNotifikasi;
}): Promise<number> {
  const penerima = [...new Set(params.userIds)].filter(
    (id) => id && id !== params.kecualiUserId,
  );
  if (penerima.length === 0) return 0;
  try {
    const hasil = await prisma.notifikasi.createMany({
      data: penerima.map((userId) => ({
        madrasahId: params.madrasahId,
        userId,
        judul: params.notifikasi.judul,
        isi: params.notifikasi.isi,
        tautan: params.notifikasi.tautan ?? null,
      })),
    });
    return hasil.count;
  } catch {
    return 0;
  }
}

/** Notifikasi ke semua membership aktif dengan role tertentu di tenant. */
export async function notifikasiUntukRole(params: {
  madrasahId: string;
  roles: Role[];
  kecualiUserId?: string;
  notifikasi: IsiNotifikasi;
}): Promise<number> {
  const memberships = await prisma.membership.findMany({
    where: {
      madrasahId: params.madrasahId,
      role: { in: params.roles },
      isAktif: true,
      user: { isAktif: true, deletedAt: null },
    },
    select: { userId: true },
  });
  return kirimNotifikasi({
    madrasahId: params.madrasahId,
    userIds: memberships.map((m) => m.userId),
    kecualiUserId: params.kecualiUserId,
    notifikasi: params.notifikasi,
  });
}

/**
 * Notifikasi ke akun portal siswa tersebut dan akun wali muridnya
 * (bila sudah dibuat admin lewat /pengguna).
 */
export async function notifikasiUntukSiswa(params: {
  madrasahId: string;
  siswaId: string;
  kecualiUserId?: string;
  notifikasi: IsiNotifikasi;
}): Promise<number> {
  const [siswa, waliList, memberships] = await Promise.all([
    prisma.siswa.findFirst({
      where: { id: params.siswaId, madrasahId: params.madrasahId },
      select: { userId: true },
    }),
    prisma.waliMurid.findMany({
      where: { madrasahId: params.madrasahId, siswaId: params.siswaId },
      select: { id: true, userId: true },
    }),
    prisma.membership.findMany({
      where: {
        madrasahId: params.madrasahId,
        isAktif: true,
        OR: [
          { siswaId: params.siswaId },
          { waliMurid: { siswaId: params.siswaId } },
        ],
      },
      select: { userId: true },
    }),
  ]);
  const userIds = [
    ...(siswa?.userId ? [siswa.userId] : []),
    ...waliList.flatMap((w) => (w.userId ? [w.userId] : [])),
    ...memberships.map((m) => m.userId),
  ];
  return kirimNotifikasi({
    madrasahId: params.madrasahId,
    userIds,
    kecualiUserId: params.kecualiUserId,
    notifikasi: params.notifikasi,
  });
}

export async function jumlahNotifikasiBelumDibaca(
  madrasahId: string,
  userId: string,
): Promise<number> {
  return prisma.notifikasi.count({
    where: { madrasahId, userId, dibacaAt: null },
  });
}
