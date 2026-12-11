import { cache } from "react";
import { prisma } from "@/lib/prisma";

/**
 * Konteks akademik aktif per madrasah, di-cache per request (React cache)
 * agar layout dan halaman yang sama-sama membutuhkannya hanya query sekali.
 */
export const getTahunAjaranAktif = cache(async (madrasahId: string) =>
  prisma.tahunAjaran.findFirst({
    where: { madrasahId, isAktif: true, deletedAt: null },
  }),
);

export const getSemesterAktif = cache(async (madrasahId: string) =>
  prisma.semester.findFirst({
    where: { madrasahId, isAktif: true, deletedAt: null },
  }),
);
