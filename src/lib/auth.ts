import { cache } from "react";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";

export const SESSION_COOKIE = "sim_madrasah_session";

export interface SessionPayload {
  userId: string;
  email: string;
  nama: string;
  isSuperAdmin: boolean;
  // Konteks tenant aktif. Kosong untuk super admin platform.
  madrasahId?: string;
  madrasahNama?: string;
  role?: Role;
}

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

// Di-cache per request: layout + halaman tidak memverifikasi JWT berulang.
export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
});

/** Wajib login; kalau belum, arahkan ke /login. */
export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

/**
 * Wajib punya konteks madrasah (tenant). Super admin tanpa membership
 * diarahkan ke dashboard platform. madrasahId SELALU dari sesi, tidak
 * pernah dari input pengguna — ini kunci isolasi data antar-madrasah.
 */
export async function requireTenant(): Promise<
  SessionPayload & { madrasahId: string; role: Role }
> {
  const session = await requireSession();
  if (!session.madrasahId || !session.role) redirect("/dashboard");
  return session as SessionPayload & { madrasahId: string; role: Role };
}

/** Cek role di server untuk halaman/aksi tenant. */
export async function requireRole(
  roles: Role[],
): Promise<SessionPayload & { madrasahId: string; role: Role }> {
  const session = await requireTenant();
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
  ADMIN_MADRASAH: "Admin Madrasah",
  KEPALA_MADRASAH: "Kepala Madrasah",
  GURU: "Guru",
  TATA_USAHA: "Tata Usaha",
  BENDAHARA: "Bendahara",
  PUSTAKAWAN: "Pustakawan",
  SISWA: "Siswa",
  WALI_MURID: "Wali Murid",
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
