-- CreateEnum
CREATE TYPE "JenisKomponenNilai" AS ENUM ('TUGAS', 'ULANGAN', 'UTS', 'UAS', 'PRAKTIK', 'LAINNYA');

-- CreateTable
CREATE TABLE "KkmMapel" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "mataPelajaranId" TEXT NOT NULL,
    "kkm" INTEGER NOT NULL DEFAULT 75,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KkmMapel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KomponenNilai" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "semesterId" TEXT NOT NULL,
    "rombelId" TEXT NOT NULL,
    "mataPelajaranId" TEXT NOT NULL,
    "guruId" TEXT,
    "nama" TEXT NOT NULL,
    "jenis" "JenisKomponenNilai" NOT NULL DEFAULT 'TUGAS',
    "bobot" INTEGER NOT NULL,
    "tanggal" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KomponenNilai_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NilaiSiswa" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "komponenNilaiId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "nilai" DOUBLE PRECISION NOT NULL,
    "catatan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NilaiSiswa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SikapRapor" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "semesterId" TEXT NOT NULL,
    "predikatSikap" TEXT,
    "deskripsiSikap" TEXT,
    "ekstrakurikuler" TEXT,
    "catatanWali" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SikapRapor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KkmMapel_madrasahId_idx" ON "KkmMapel"("madrasahId");

-- CreateIndex
CREATE UNIQUE INDEX "KkmMapel_madrasahId_mataPelajaranId_key" ON "KkmMapel"("madrasahId", "mataPelajaranId");

-- CreateIndex
CREATE INDEX "KomponenNilai_madrasahId_semesterId_rombelId_idx" ON "KomponenNilai"("madrasahId", "semesterId", "rombelId");

-- CreateIndex
CREATE INDEX "KomponenNilai_madrasahId_semesterId_mataPelajaranId_idx" ON "KomponenNilai"("madrasahId", "semesterId", "mataPelajaranId");

-- CreateIndex
CREATE INDEX "NilaiSiswa_madrasahId_siswaId_idx" ON "NilaiSiswa"("madrasahId", "siswaId");

-- CreateIndex
CREATE UNIQUE INDEX "NilaiSiswa_komponenNilaiId_siswaId_key" ON "NilaiSiswa"("komponenNilaiId", "siswaId");

-- CreateIndex
CREATE INDEX "SikapRapor_madrasahId_semesterId_idx" ON "SikapRapor"("madrasahId", "semesterId");

-- CreateIndex
CREATE UNIQUE INDEX "SikapRapor_madrasahId_siswaId_semesterId_key" ON "SikapRapor"("madrasahId", "siswaId", "semesterId");

-- AddForeignKey
ALTER TABLE "KkmMapel" ADD CONSTRAINT "KkmMapel_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KkmMapel" ADD CONSTRAINT "KkmMapel_mataPelajaranId_fkey" FOREIGN KEY ("mataPelajaranId") REFERENCES "MataPelajaran"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KomponenNilai" ADD CONSTRAINT "KomponenNilai_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KomponenNilai" ADD CONSTRAINT "KomponenNilai_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "Semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KomponenNilai" ADD CONSTRAINT "KomponenNilai_rombelId_fkey" FOREIGN KEY ("rombelId") REFERENCES "Rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KomponenNilai" ADD CONSTRAINT "KomponenNilai_mataPelajaranId_fkey" FOREIGN KEY ("mataPelajaranId") REFERENCES "MataPelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KomponenNilai" ADD CONSTRAINT "KomponenNilai_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NilaiSiswa" ADD CONSTRAINT "NilaiSiswa_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NilaiSiswa" ADD CONSTRAINT "NilaiSiswa_komponenNilaiId_fkey" FOREIGN KEY ("komponenNilaiId") REFERENCES "KomponenNilai"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NilaiSiswa" ADD CONSTRAINT "NilaiSiswa_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SikapRapor" ADD CONSTRAINT "SikapRapor_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SikapRapor" ADD CONSTRAINT "SikapRapor_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SikapRapor" ADD CONSTRAINT "SikapRapor_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "Semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

