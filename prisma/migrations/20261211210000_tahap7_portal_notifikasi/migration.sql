-- CreateEnum
CREATE TYPE "TargetPengumuman" AS ENUM ('SEMUA', 'GURU', 'SISWA', 'WALI');

-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "isAktif" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "siswaId" TEXT,
ADD COLUMN     "waliMuridId" TEXT;

-- CreateTable
CREATE TABLE "Notifikasi" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "tautan" TEXT,
    "dibacaAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notifikasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pengumuman" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "target" "TargetPengumuman" NOT NULL DEFAULT 'SEMUA',
    "dibuatOlehId" TEXT NOT NULL,
    "isAktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pengumuman_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notifikasi_madrasahId_userId_dibacaAt_idx" ON "Notifikasi"("madrasahId", "userId", "dibacaAt");

-- CreateIndex
CREATE INDEX "Notifikasi_userId_createdAt_idx" ON "Notifikasi"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Pengumuman_madrasahId_isAktif_target_idx" ON "Pengumuman"("madrasahId", "isAktif", "target");

-- CreateIndex
CREATE INDEX "Pengumuman_madrasahId_createdAt_idx" ON "Pengumuman"("madrasahId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_siswaId_key" ON "Membership"("siswaId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_waliMuridId_key" ON "Membership"("waliMuridId");

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_waliMuridId_fkey" FOREIGN KEY ("waliMuridId") REFERENCES "WaliMurid"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notifikasi" ADD CONSTRAINT "Notifikasi_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notifikasi" ADD CONSTRAINT "Notifikasi_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pengumuman" ADD CONSTRAINT "Pengumuman_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pengumuman" ADD CONSTRAINT "Pengumuman_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

