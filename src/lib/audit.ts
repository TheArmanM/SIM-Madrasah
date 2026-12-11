import { prisma } from "@/lib/prisma";

export async function catatAudit(params: {
  madrasahId?: string | null;
  userId?: string | null;
  aksi: string;
  entitas: string;
  entitasId?: string;
  detail?: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        madrasahId: params.madrasahId ?? null,
        userId: params.userId ?? null,
        aksi: params.aksi,
        entitas: params.entitas,
        entitasId: params.entitasId,
        detail: params.detail as never,
      },
    });
  } catch {
    // Audit tidak boleh menggagalkan aksi utama.
  }
}
