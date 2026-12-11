-- CreateEnum
CREATE TYPE "Hari" AS ENUM ('SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU', 'AHAD');

-- CreateEnum
CREATE TYPE "StatusAbsensi" AS ENUM ('HADIR', 'IZIN', 'SAKIT', 'ALPA', 'TERLAMBAT');

-- CreateEnum
CREATE TYPE "JenisAgenda" AS ENUM ('AGENDA', 'PENGUMUMAN', 'LIBUR', 'UJIAN', 'KEGIATAN');

-- CreateTable
CREATE TABLE "Ruang" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kapasitas" INTEGER,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ruang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JadwalPelajaran" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "tahunAjaranId" TEXT NOT NULL,
    "semesterId" TEXT NOT NULL,
    "rombelId" TEXT NOT NULL,
    "mataPelajaranId" TEXT NOT NULL,
    "guruId" TEXT NOT NULL,
    "ruangId" TEXT,
    "hari" "Hari" NOT NULL,
    "jamMulaiMenit" INTEGER NOT NULL,
    "jamSelesaiMenit" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JadwalPelajaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AbsensiSiswa" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "status" "StatusAbsensi" NOT NULL DEFAULT 'HADIR',
    "keterangan" TEXT,
    "dicatatOlehId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AbsensiSiswa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AbsensiGuru" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "guruId" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "status" "StatusAbsensi" NOT NULL DEFAULT 'HADIR',
    "jamMasukMenit" INTEGER,
    "jamPulangMenit" INTEGER,
    "keterangan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AbsensiGuru_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JurnalMengajar" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "guruId" TEXT NOT NULL,
    "rombelId" TEXT NOT NULL,
    "mataPelajaranId" TEXT NOT NULL,
    "jadwalId" TEXT,
    "tanggal" DATE NOT NULL,
    "materi" TEXT NOT NULL,
    "catatan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JurnalMengajar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgendaMadrasah" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "jenis" "JenisAgenda" NOT NULL DEFAULT 'AGENDA',
    "tanggalMulai" DATE NOT NULL,
    "tanggalSelesai" DATE,
    "deskripsi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgendaMadrasah_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Ruang_madrasahId_idx" ON "Ruang"("madrasahId");

-- CreateIndex
CREATE UNIQUE INDEX "Ruang_madrasahId_nama_key" ON "Ruang"("madrasahId", "nama");

-- CreateIndex
CREATE INDEX "JadwalPelajaran_madrasahId_tahunAjaranId_semesterId_hari_idx" ON "JadwalPelajaran"("madrasahId", "tahunAjaranId", "semesterId", "hari");

-- CreateIndex
CREATE INDEX "JadwalPelajaran_madrasahId_rombelId_hari_idx" ON "JadwalPelajaran"("madrasahId", "rombelId", "hari");

-- CreateIndex
CREATE INDEX "JadwalPelajaran_madrasahId_guruId_hari_idx" ON "JadwalPelajaran"("madrasahId", "guruId", "hari");

-- CreateIndex
CREATE INDEX "JadwalPelajaran_madrasahId_ruangId_hari_idx" ON "JadwalPelajaran"("madrasahId", "ruangId", "hari");

-- CreateIndex
CREATE INDEX "AbsensiSiswa_madrasahId_tanggal_idx" ON "AbsensiSiswa"("madrasahId", "tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "AbsensiSiswa_madrasahId_siswaId_tanggal_key" ON "AbsensiSiswa"("madrasahId", "siswaId", "tanggal");

-- CreateIndex
CREATE INDEX "AbsensiGuru_madrasahId_tanggal_idx" ON "AbsensiGuru"("madrasahId", "tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "AbsensiGuru_madrasahId_guruId_tanggal_key" ON "AbsensiGuru"("madrasahId", "guruId", "tanggal");

-- CreateIndex
CREATE INDEX "JurnalMengajar_madrasahId_tanggal_idx" ON "JurnalMengajar"("madrasahId", "tanggal");

-- CreateIndex
CREATE INDEX "JurnalMengajar_madrasahId_guruId_tanggal_idx" ON "JurnalMengajar"("madrasahId", "guruId", "tanggal");

-- CreateIndex
CREATE INDEX "AgendaMadrasah_madrasahId_tanggalMulai_idx" ON "AgendaMadrasah"("madrasahId", "tanggalMulai");

-- AddForeignKey
ALTER TABLE "Ruang" ADD CONSTRAINT "Ruang_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JadwalPelajaran" ADD CONSTRAINT "JadwalPelajaran_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JadwalPelajaran" ADD CONSTRAINT "JadwalPelajaran_tahunAjaranId_fkey" FOREIGN KEY ("tahunAjaranId") REFERENCES "TahunAjaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JadwalPelajaran" ADD CONSTRAINT "JadwalPelajaran_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "Semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JadwalPelajaran" ADD CONSTRAINT "JadwalPelajaran_rombelId_fkey" FOREIGN KEY ("rombelId") REFERENCES "Rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JadwalPelajaran" ADD CONSTRAINT "JadwalPelajaran_mataPelajaranId_fkey" FOREIGN KEY ("mataPelajaranId") REFERENCES "MataPelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JadwalPelajaran" ADD CONSTRAINT "JadwalPelajaran_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JadwalPelajaran" ADD CONSTRAINT "JadwalPelajaran_ruangId_fkey" FOREIGN KEY ("ruangId") REFERENCES "Ruang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsensiSiswa" ADD CONSTRAINT "AbsensiSiswa_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsensiSiswa" ADD CONSTRAINT "AbsensiSiswa_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsensiSiswa" ADD CONSTRAINT "AbsensiSiswa_dicatatOlehId_fkey" FOREIGN KEY ("dicatatOlehId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsensiGuru" ADD CONSTRAINT "AbsensiGuru_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbsensiGuru" ADD CONSTRAINT "AbsensiGuru_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JurnalMengajar" ADD CONSTRAINT "JurnalMengajar_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JurnalMengajar" ADD CONSTRAINT "JurnalMengajar_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JurnalMengajar" ADD CONSTRAINT "JurnalMengajar_rombelId_fkey" FOREIGN KEY ("rombelId") REFERENCES "Rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JurnalMengajar" ADD CONSTRAINT "JurnalMengajar_mataPelajaranId_fkey" FOREIGN KEY ("mataPelajaranId") REFERENCES "MataPelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JurnalMengajar" ADD CONSTRAINT "JurnalMengajar_jadwalId_fkey" FOREIGN KEY ("jadwalId") REFERENCES "JadwalPelajaran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgendaMadrasah" ADD CONSTRAINT "AgendaMadrasah_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

