import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Fallback placeholder hanya agar build tidak gagal saat DATABASE_URL
// belum diset; query nyata tetap membutuhkan DATABASE_URL yang benar.
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: {
        url:
          process.env.DATABASE_URL ??
          "postgresql://postgres:postgres@localhost:5432/sim_madrasah?schema=public",
      },
    },
  });

// Selalu simpan di global: di produksi tiap chunk route bisa memuat
// modul ini terpisah, dan tanpa singleton tiap chunk membuat
// PrismaClient + pool koneksi sendiri (boros koneksi, bisa gagal
// "can't reach database" saat pool database terbatas).
globalForPrisma.prisma = prisma;
