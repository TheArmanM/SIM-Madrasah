-- Model hybrid: operator platform terbatas, status langganan,
-- izin akses bantuan sementara, dan permintaan penghapusan tenant.
ALTER TABLE "User" RENAME COLUMN "isSuperAdmin" TO "isOperator";

CREATE TYPE "StatusLangganan" AS ENUM ('UJI_COBA', 'AKTIF', 'NONAKTIF');

ALTER TABLE "Madrasah"
  ADD COLUMN "statusLangganan" "StatusLangganan" NOT NULL DEFAULT 'UJI_COBA',
  ADD COLUMN "hapusDimintaAt" TIMESTAMP(3),
  ADD COLUMN "hapusTerjadwalAt" TIMESTAMP(3),
  ADD COLUMN "hapusDimintaOlehId" TEXT,
  ADD COLUMN "statusSebelumPenghapusan" "StatusLangganan";

-- Tenant yang sudah ada sebelum migrasi dianggap aktif agar layanan
-- yang sedang berjalan tidak terputus; tenant baru mulai sebagai uji coba.
UPDATE "Madrasah" SET "statusLangganan" = 'AKTIF' WHERE "isAktif" = true;
UPDATE "Madrasah" SET "statusLangganan" = 'NONAKTIF' WHERE "isAktif" = false;

CREATE TABLE "IzinAksesBantuan" (
  "id" TEXT NOT NULL,
  "madrasahId" TEXT NOT NULL,
  "operatorUserId" TEXT NOT NULL,
  "diberikanOlehId" TEXT NOT NULL,
  "alasan" TEXT NOT NULL,
  "mulaiAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "berakhirAt" TIMESTAMP(3) NOT NULL,
  "dicabutAt" TIMESTAMP(3),
  "dicabutOlehId" TEXT,
  "terakhirDipakaiAt" TIMESTAMP(3),
  "jumlahPemakaian" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "IzinAksesBantuan_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "IzinAksesBantuan_madrasahId_berakhirAt_dicabutAt_idx"
  ON "IzinAksesBantuan"("madrasahId", "berakhirAt", "dicabutAt");
CREATE INDEX "IzinAksesBantuan_operatorUserId_berakhirAt_dicabutAt_idx"
  ON "IzinAksesBantuan"("operatorUserId", "berakhirAt", "dicabutAt");

ALTER TABLE "Madrasah" ADD CONSTRAINT "Madrasah_hapusDimintaOlehId_fkey"
  FOREIGN KEY ("hapusDimintaOlehId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "IzinAksesBantuan" ADD CONSTRAINT "IzinAksesBantuan_madrasahId_fkey"
  FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IzinAksesBantuan" ADD CONSTRAINT "IzinAksesBantuan_operatorUserId_fkey"
  FOREIGN KEY ("operatorUserId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "IzinAksesBantuan" ADD CONSTRAINT "IzinAksesBantuan_diberikanOlehId_fkey"
  FOREIGN KEY ("diberikanOlehId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IzinAksesBantuan" ADD CONSTRAINT "IzinAksesBantuan_dicabutOlehId_fkey"
  FOREIGN KEY ("dicabutOlehId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "MadrasahFitur" (
  "id" TEXT NOT NULL,
  "madrasahId" TEXT NOT NULL,
  "kode" TEXT NOT NULL,
  "isAktif" BOOLEAN NOT NULL DEFAULT false,
  "diaktifkanOlehId" TEXT,
  "diaktifkanAt" TIMESTAMP(3),
  "dinonaktifkanAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MadrasahFitur_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MadrasahFitur_madrasahId_kode_key" ON "MadrasahFitur"("madrasahId", "kode");
CREATE INDEX "MadrasahFitur_madrasahId_isAktif_idx" ON "MadrasahFitur"("madrasahId", "isAktif");
ALTER TABLE "MadrasahFitur" ADD CONSTRAINT "MadrasahFitur_madrasahId_fkey"
  FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MadrasahFitur" ADD CONSTRAINT "MadrasahFitur_diaktifkanOlehId_fkey"
  FOREIGN KEY ("diaktifkanOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Tenant lama sudah memakai modul tambahan ini; aktifkan agar tidak ada
-- fitur yang tiba-tiba hilang. Tenant baru mulai dari fitur inti saja.
INSERT INTO "MadrasahFitur" ("id", "madrasahId", "kode", "isAktif", "diaktifkanAt", "createdAt", "updatedAt")
SELECT md5(random()::text || clock_timestamp()::text || m."id" || k.kode), m."id", k.kode, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m
CROSS JOIN (VALUES ('PERPUSTAKAAN'), ('INVENTARIS'), ('PERSURATAN')) AS k(kode)
WHERE m."deletedAt" IS NULL;

CREATE TABLE "UndanganAdmin" (
  "id" TEXT NOT NULL,
  "madrasahId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "berakhirAt" TIMESTAMP(3) NOT NULL,
  "dipakaiAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UndanganAdmin_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "UndanganAdmin_tokenHash_key" ON "UndanganAdmin"("tokenHash");
CREATE INDEX "UndanganAdmin_madrasahId_idx" ON "UndanganAdmin"("madrasahId");
CREATE INDEX "UndanganAdmin_userId_idx" ON "UndanganAdmin"("userId");
ALTER TABLE "UndanganAdmin" ADD CONSTRAINT "UndanganAdmin_madrasahId_fkey"
  FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UndanganAdmin" ADD CONSTRAINT "UndanganAdmin_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
