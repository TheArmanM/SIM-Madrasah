import { prisma } from "@/lib/prisma";
import type { SessionPayload } from "@/lib/auth";

/** Siswa yang terhubung ke akun portal siswa/wali. */
export async function siswaIdsPortal(session: SessionPayload & { madrasahId: string }): Promise<string[]> {
  const membership = await prisma.membership.findFirst({
    where: { userId: session.userId, madrasahId: session.madrasahId, role: session.role, isAktif: true },
    select: { siswaId: true, waliMuridId: true },
  });
  if (session.role === "SISWA") {
    if (membership?.siswaId) return [membership.siswaId];
    const s = await prisma.siswa.findFirst({ where: { madrasahId: session.madrasahId, userId: session.userId }, select: { id: true } });
    return s ? [s.id] : [];
  }
  if (session.role === "WALI_MURID") {
    const wali = await prisma.waliMurid.findMany({
      where: { madrasahId: session.madrasahId, OR: [{ userId: session.userId }, ...(membership?.waliMuridId ? [{ id: membership.waliMuridId }] : [])] },
      select: { siswaId: true },
    });
    return [...new Set(wali.map((w) => w.siswaId))];
  }
  return [];
}
export async function rombelIdsSiswa(siswaIds: string[]): Promise<string[]> {
  if (!siswaIds.length) return [];
  const rows = await prisma.penempatanSiswa.findMany({ where: { siswaId: { in: siswaIds } }, select: { rombelId: true } });
  return [...new Set(rows.map((r) => r.rombelId))];
}
