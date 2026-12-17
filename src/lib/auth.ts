import { cache } from "react";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, StatusLangganan } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { catatAudit } from "@/lib/audit";

export const SESSION_COOKIE = "sim_madrasah_session";

export interface SessionPayload {
  userId: string;
  email: string;
  nama: string;
  isOperator: boolean;
  // Konteks tenant aktif. Kosong untuk operator platform tanpa izin bantuan.
  madrasahId?: string;
  madrasahNama?: string;
  role?: Role;
  // Terisi hanya bila operator masuk tenant lewat izin bantuan sementara.
  aksesBantuanId?: string;
  statusLangganan?: StatusLangganan;
}

type SessionLama = Partial<SessionPayload> & { isSuperAdmin?: boolean };

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET belum diset atau kurang dari 32 karakter. Lihat .env.example.",
    );
  }
  return new TextEncoder().encode(secret);
}

export async function createSession(payload: SessionPayload): Promise<void> {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

// JWT hanya membawa identitas + konteks yang dipilih. Hak akses selalu
// divalidasi ulang ke database pada requireSession/requireTenant, sehingga
// pencabutan membership/izin bantuan dan perubahan status langganan
// langsung berlaku tanpa menunggu JWT kedaluwarsa.
export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    const lama = payload as SessionLama;
    if (!lama.userId || !lama.email || !lama.nama) return null;
    return {
      userId: lama.userId,
      email: lama.email,
      nama: lama.nama,
      // Sesi lama sebelum model hybrid memakai isSuperAdmin.
      isOperator: Boolean(lama.isOperator ?? lama.isSuperAdmin),
      madrasahId: lama.madrasahId,
      madrasahNama: lama.madrasahNama,
      role: lama.role,
      aksesBantuanId: lama.aksesBantuanId,
      statusLangganan: lama.statusLangganan,
    };
  } catch {
    return null;
  }
});

async function validasiPengguna(
  session: SessionPayload,
): Promise<SessionPayload | null> {
  const user = await prisma.user.findFirst({
    where: { id: session.userId, deletedAt: null, isAktif: true },
    select: { id: true, email: true, nama: true, isOperator: true },
  });
  if (!user) return null;
  return {
    ...session,
    userId: user.id,
    email: user.email,
    nama: user.nama,
    isOperator: user.isOperator,
  };
}

/** Wajib login dan akun masih aktif di database. */
export async function requireSession(): Promise<SessionPayload> {
  const mentah = await getSession();
  if (!mentah) redirect("/login");
  const session = await validasiPengguna(mentah);
  if (!session) redirect("/login");
  return session;
}

/** Wajib akun operator platform (bukan otoritas di dalam tenant). */
export async function requireOperator(): Promise<SessionPayload> {
  const session = await requireSession();
  if (!session.isOperator) redirect("/dashboard?error=akses-ditolak");
  return session;
}

export interface HasilValidasiTenant {
  session: SessionPayload & { madrasahId: string; role: Role };
  statusLangganan: StatusLangganan;
  penghapusanDiminta: boolean;
}

/**
 * Validasi konteks tenant ke database. Mengembalikan null bila membership
 * atau izin bantuan sudah tidak berlaku. Operator tanpa membership dan
 * tanpa izin bantuan aktif tidak pernah lolos dari sini.
 */
export async function validasiTenant(
  sessionAwal: SessionPayload,
): Promise<HasilValidasiTenant | null> {
  if (!sessionAwal.madrasahId || !sessionAwal.role) return null;
  const roleAwal: Role = sessionAwal.role;
  const session = await validasiPengguna(sessionAwal);
  if (!session) return null;

  const madrasah = await prisma.madrasah.findFirst({
    where: { id: session.madrasahId, deletedAt: null },
    select: {
      id: true,
      nama: true,
      statusLangganan: true,
      hapusDimintaAt: true,
    },
  });
  if (!madrasah) return null;

  if (session.aksesBantuanId) {
    // Jalur operator: hanya lewat izin bantuan yang masih aktif.
    if (!session.isOperator || roleAwal !== "ADMIN_MADRASAH") return null;
    const sekarang = new Date();
    const izin = await prisma.izinAksesBantuan.findFirst({
      where: {
        id: session.aksesBantuanId,
        madrasahId: madrasah.id,
        operatorUserId: session.userId,
        dicabutAt: null,
        mulaiAt: { lte: sekarang },
        berakhirAt: { gt: sekarang },
      },
    });
    if (!izin) return null;
    // Catat pemakaian paling sering sekali per 5 menit agar audit terbaca
    // dan halaman tidak menulis database pada setiap request.
    if (
      !izin.terakhirDipakaiAt ||
      sekarang.getTime() - izin.terakhirDipakaiAt.getTime() > 5 * 60 * 1000
    ) {
      await prisma.izinAksesBantuan.update({
        where: { id: izin.id },
        data: {
          terakhirDipakaiAt: sekarang,
          jumlahPemakaian: { increment: 1 },
        },
      });
      await catatAudit({
        madrasahId: madrasah.id,
        userId: session.userId,
        aksi: "AKSES_BANTUAN_DIGUNAKAN",
        entitas: "IzinAksesBantuan",
        entitasId: izin.id,
        detail: { berakhirAt: izin.berakhirAt.toISOString() },
      });
    }
  } else {
    // Jalur anggota tenant: membership aktif dengan role yang sama persis.
    const membership = await prisma.membership.findFirst({
      where: {
        userId: session.userId,
        madrasahId: madrasah.id,
        role: roleAwal,
        isAktif: true,
      },
      select: { id: true },
    });
    if (!membership) return null;
  }

  return {
    session: {
      ...session,
      madrasahId: madrasah.id,
      madrasahNama: madrasah.nama,
      role: roleAwal,
      statusLangganan: madrasah.statusLangganan,
    },
    statusLangganan: madrasah.statusLangganan,
    penghapusanDiminta: Boolean(madrasah.hapusDimintaAt),
  };
}

export interface OpsiTenant {
  /** Izinkan tenant NONAKTIF (halaman privasi/ekspor/penghapusan). */
  izinkanNonaktif?: boolean;
  /** Tolak sesi operator yang masuk lewat izin bantuan. */
  larangBantuan?: boolean;
}

/**
 * Wajib punya konteks madrasah (tenant) yang masih sah di database.
 * madrasahId SELALU dari sesi tervalidasi, tidak pernah dari input
 * pengguna — ini kunci isolasi data antar-madrasah.
 */
export async function requireTenant(
  opsi: OpsiTenant = {},
): Promise<SessionPayload & { madrasahId: string; role: Role }> {
  const mentah = await getSession();
  if (!mentah) redirect("/login");
  if (!mentah.madrasahId || !mentah.role) {
    redirect(mentah.isOperator ? "/operator" : "/dashboard");
  }
  const hasil = await validasiTenant(mentah);
  if (!hasil) redirect("/keluar-konteks");
  const { session } = hasil;
  if (opsi.larangBantuan && session.aksesBantuanId) {
    redirect("/dashboard?error=akses-ditolak");
  }
  const nonaktif =
    hasil.statusLangganan === "NONAKTIF" || hasil.penghapusanDiminta;
  if (nonaktif && !opsi.izinkanNonaktif) {
    // Operator bantuan tetap boleh membantu tenant nonaktif bila madrasah
    // memberinya izin; anggota tenant diarahkan ke halaman status.
    if (!session.aksesBantuanId) redirect("/langganan-nonaktif");
  }
  return session;
}

/** Cek role di server untuk halaman/aksi tenant. */
export async function requireRole(
  roles: Role[],
  opsi: OpsiTenant = {},
): Promise<SessionPayload & { madrasahId: string; role: Role }> {
  const session = await requireTenant(opsi);
  if (!roles.includes(session.role)) {
    // Akun portal siswa/wali tidak membuka halaman staf; arahkan ke portal.
    if (session.role === "SISWA" || session.role === "WALI_MURID") {
      redirect("/portal");
    }
    redirect("/dashboard?error=akses-ditolak");
  }
  return session;
}

export const ROLE_LIST: Role[] = [
  "ADMIN_MADRASAH",
  "KEPALA_MADRASAH",
  "GURU",
  "TATA_USAHA",
  "BENDAHARA",
  "PUSTAKAWAN",
  "SISWA",
  "WALI_MURID",
];

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN_MADRASAH: "Admin Sekolah/Madrasah",
  KEPALA_MADRASAH: "Kepala Sekolah/Madrasah",
  GURU: "Guru",
  TATA_USAHA: "Tata Usaha",
  BENDAHARA: "Bendahara",
  PUSTAKAWAN: "Pustakawan",
  SISWA: "Siswa",
  WALI_MURID: "Wali Murid",
};

export const STATUS_LANGGANAN_LABEL: Record<StatusLangganan, string> = {
  UJI_COBA: "Uji Coba",
  AKTIF: "Aktif",
  NONAKTIF: "Nonaktif",
};

// Urutan prioritas bila pengguna punya beberapa membership/role.
export const ROLE_PRIORITY: Role[] = [
  "ADMIN_MADRASAH",
  "KEPALA_MADRASAH",
  "TATA_USAHA",
  "BENDAHARA",
  "PUSTAKAWAN",
  "GURU",
  "WALI_MURID",
  "SISWA",
];
