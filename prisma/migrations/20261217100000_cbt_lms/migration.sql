ALTER TYPE "KategoriBerkas" ADD VALUE IF NOT EXISTS 'MATERI_LMS';
ALTER TYPE "KategoriBerkas" ADD VALUE IF NOT EXISTS 'TUGAS_LMS';

-- CreateEnum
CREATE TYPE "JenisSoal" AS ENUM ('PILIHAN_GANDA', 'ESAI');

-- CreateEnum
CREATE TYPE "StatusUjian" AS ENUM ('DRAF', 'TERBIT');

-- CreateEnum
CREATE TYPE "StatusPengerjaan" AS ENUM ('BERLANGSUNG', 'SELESAI');

-- CreateTable
CREATE TABLE "BankSoal" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "mataPelajaranId" TEXT NOT NULL,
    "guruId" TEXT,
    "dibuatOlehId" TEXT NOT NULL,
    "jenis" "JenisSoal" NOT NULL,
    "kategori" TEXT NOT NULL DEFAULT 'Umum',
    "tingkatKesulitan" TEXT NOT NULL DEFAULT 'SEDANG',
    "pertanyaan" TEXT NOT NULL,
    "opsi" JSONB,
    "jawabanBenar" TEXT,
    "pembahasan" TEXT,
    "poin" INTEGER NOT NULL DEFAULT 10,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BankSoal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ujian" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "mataPelajaranId" TEXT NOT NULL,
    "rombelId" TEXT NOT NULL,
    "guruId" TEXT,
    "dibuatOlehId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "mulaiAt" TIMESTAMP(3) NOT NULL,
    "selesaiAt" TIMESTAMP(3) NOT NULL,
    "durasiMenit" INTEGER NOT NULL DEFAULT 60,
    "token" TEXT,
    "acakSoal" BOOLEAN NOT NULL DEFAULT true,
    "acakOpsi" BOOLEAN NOT NULL DEFAULT true,
    "status" "StatusUjian" NOT NULL DEFAULT 'DRAF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ujian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UjianSoal" (
    "ujianId" TEXT NOT NULL,
    "bankSoalId" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "poin" INTEGER NOT NULL DEFAULT 10,

    CONSTRAINT "UjianSoal_pkey" PRIMARY KEY ("ujianId","bankSoalId")
);

-- CreateTable
CREATE TABLE "PengerjaanUjian" (
    "id" TEXT NOT NULL,
    "ujianId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "mulaiAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "selesaiAt" TIMESTAMP(3),
    "status" "StatusPengerjaan" NOT NULL DEFAULT 'BERLANGSUNG',
    "totalNilai" DOUBLE PRECISION,

    CONSTRAINT "PengerjaanUjian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JawabanUjian" (
    "id" TEXT NOT NULL,
    "pengerjaanId" TEXT NOT NULL,
    "bankSoalId" TEXT NOT NULL,
    "jawaban" TEXT NOT NULL DEFAULT '',
    "nilai" DOUBLE PRECISION,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JawabanUjian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KelasOnline" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "mataPelajaranId" TEXT NOT NULL,
    "rombelId" TEXT NOT NULL,
    "guruId" TEXT,
    "dibuatOlehId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "deskripsi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KelasOnline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MateriLms" (
    "id" TEXT NOT NULL,
    "kelasOnlineId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "tautan" TEXT,
    "berkasId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pembayaranId" TEXT,

    CONSTRAINT "MateriLms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TugasLms" (
    "id" TEXT NOT NULL,
    "kelasOnlineId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "tenggatAt" TIMESTAMP(3) NOT NULL,
    "poinMaks" INTEGER NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TugasLms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PengumpulanTugas" (
    "id" TEXT NOT NULL,
    "tugasId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "isi" TEXT,
    "tautan" TEXT,
    "berkasId" TEXT,
    "nilai" DOUBLE PRECISION,
    "feedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "pembayaranId" TEXT,

    CONSTRAINT "PengumpulanTugas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PengumumanKelas" (
    "id" TEXT NOT NULL,
    "kelasOnlineId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PengumumanKelas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BankSoal_madrasahId_mataPelajaranId_idx" ON "BankSoal"("madrasahId", "mataPelajaranId");

-- CreateIndex
CREATE INDEX "Ujian_madrasahId_status_mulaiAt_idx" ON "Ujian"("madrasahId", "status", "mulaiAt");

-- CreateIndex
CREATE UNIQUE INDEX "PengerjaanUjian_ujianId_siswaId_key" ON "PengerjaanUjian"("ujianId", "siswaId");

-- CreateIndex
CREATE UNIQUE INDEX "JawabanUjian_pengerjaanId_bankSoalId_key" ON "JawabanUjian"("pengerjaanId", "bankSoalId");

-- CreateIndex
CREATE INDEX "KelasOnline_madrasahId_rombelId_idx" ON "KelasOnline"("madrasahId", "rombelId");

-- CreateIndex
CREATE UNIQUE INDEX "PengumpulanTugas_tugasId_siswaId_key" ON "PengumpulanTugas"("tugasId", "siswaId");

-- AddForeignKey
ALTER TABLE "BankSoal" ADD CONSTRAINT "BankSoal_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankSoal" ADD CONSTRAINT "BankSoal_mataPelajaranId_fkey" FOREIGN KEY ("mataPelajaranId") REFERENCES "MataPelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ujian" ADD CONSTRAINT "Ujian_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ujian" ADD CONSTRAINT "Ujian_mataPelajaranId_fkey" FOREIGN KEY ("mataPelajaranId") REFERENCES "MataPelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ujian" ADD CONSTRAINT "Ujian_rombelId_fkey" FOREIGN KEY ("rombelId") REFERENCES "Rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UjianSoal" ADD CONSTRAINT "UjianSoal_ujianId_fkey" FOREIGN KEY ("ujianId") REFERENCES "Ujian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UjianSoal" ADD CONSTRAINT "UjianSoal_bankSoalId_fkey" FOREIGN KEY ("bankSoalId") REFERENCES "BankSoal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengerjaanUjian" ADD CONSTRAINT "PengerjaanUjian_ujianId_fkey" FOREIGN KEY ("ujianId") REFERENCES "Ujian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JawabanUjian" ADD CONSTRAINT "JawabanUjian_pengerjaanId_fkey" FOREIGN KEY ("pengerjaanId") REFERENCES "PengerjaanUjian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JawabanUjian" ADD CONSTRAINT "JawabanUjian_bankSoalId_fkey" FOREIGN KEY ("bankSoalId") REFERENCES "BankSoal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KelasOnline" ADD CONSTRAINT "KelasOnline_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KelasOnline" ADD CONSTRAINT "KelasOnline_mataPelajaranId_fkey" FOREIGN KEY ("mataPelajaranId") REFERENCES "MataPelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KelasOnline" ADD CONSTRAINT "KelasOnline_rombelId_fkey" FOREIGN KEY ("rombelId") REFERENCES "Rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MateriLms" ADD CONSTRAINT "MateriLms_kelasOnlineId_fkey" FOREIGN KEY ("kelasOnlineId") REFERENCES "KelasOnline"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MateriLms" ADD CONSTRAINT "MateriLms_berkasId_fkey" FOREIGN KEY ("berkasId") REFERENCES "Berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MateriLms" ADD CONSTRAINT "MateriLms_pembayaranId_fkey" FOREIGN KEY ("pembayaranId") REFERENCES "Pembayaran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TugasLms" ADD CONSTRAINT "TugasLms_kelasOnlineId_fkey" FOREIGN KEY ("kelasOnlineId") REFERENCES "KelasOnline"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengumpulanTugas" ADD CONSTRAINT "PengumpulanTugas_tugasId_fkey" FOREIGN KEY ("tugasId") REFERENCES "TugasLms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengumpulanTugas" ADD CONSTRAINT "PengumpulanTugas_berkasId_fkey" FOREIGN KEY ("berkasId") REFERENCES "Berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengumpulanTugas" ADD CONSTRAINT "PengumpulanTugas_pembayaranId_fkey" FOREIGN KEY ("pembayaranId") REFERENCES "Pembayaran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengumumanKelas" ADD CONSTRAINT "PengumumanKelas_kelasOnlineId_fkey" FOREIGN KEY ("kelasOnlineId") REFERENCES "KelasOnline"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "MadrasahFitur" ("id","madrasahId","kode","isAktif","diaktifkanAt","createdAt","updatedAt")
SELECT 'fitur-' || m."slug" || '-cbt', m."id", 'CBT_UJIAN_ONLINE', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" IN ('madrasah-demo','madrasah-demo-mts','madrasah-demo-ma','sekolah-demo-smp')
ON CONFLICT ("madrasahId","kode") DO UPDATE SET "isAktif"=true,"dinonaktifkanAt"=NULL;
INSERT INTO "MadrasahFitur" ("id","madrasahId","kode","isAktif","diaktifkanAt","createdAt","updatedAt")
SELECT 'fitur-' || m."slug" || '-lms', m."id", 'LMS_KELAS_ONLINE', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" IN ('madrasah-demo','madrasah-demo-mts','madrasah-demo-ma','sekolah-demo-smp')
ON CONFLICT ("madrasahId","kode") DO UPDATE SET "isAktif"=true,"dinonaktifkanAt"=NULL;
