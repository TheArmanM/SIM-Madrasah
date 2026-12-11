-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN_MADRASAH', 'KEPALA_MADRASAH', 'GURU', 'TATA_USAHA', 'BENDAHARA', 'PUSTAKAWAN', 'SISWA', 'WALI_MURID');

-- CreateEnum
CREATE TYPE "JenisKelamin" AS ENUM ('LAKI_LAKI', 'PEREMPUAN');

-- CreateEnum
CREATE TYPE "TipeSemester" AS ENUM ('GANJIL', 'GENAP');

-- CreateEnum
CREATE TYPE "StatusSiswa" AS ENUM ('AKTIF', 'CUTI', 'PINDAH', 'LULUS', 'KELUAR');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
    "isAktif" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Madrasah" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "npsn" TEXT,
    "alamat" TEXT,
    "telepon" TEXT,
    "email" TEXT,
    "isAktif" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Madrasah_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TahunAjaran" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "tanggalMulai" DATE,
    "tanggalSelesai" DATE,
    "isAktif" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TahunAjaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Semester" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "tahunAjaranId" TEXT NOT NULL,
    "tipe" "TipeSemester" NOT NULL,
    "isAktif" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Semester_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Jenjang" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Jenjang_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tingkat" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "jenjangId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tingkat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rombel" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "tingkatId" TEXT NOT NULL,
    "tahunAjaranId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kapasitas" INTEGER,
    "waliKelasId" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Rombel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MataPelajaran" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kelompok" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MataPelajaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Guru" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "userId" TEXT,
    "nip" TEXT,
    "nama" TEXT NOT NULL,
    "jenisKelamin" "JenisKelamin",
    "tanggalLahir" DATE,
    "email" TEXT,
    "telepon" TEXT,
    "alamat" TEXT,
    "isAktif" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Guru_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Siswa" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "userId" TEXT,
    "nis" TEXT,
    "nisn" TEXT,
    "nama" TEXT NOT NULL,
    "jenisKelamin" "JenisKelamin",
    "tanggalLahir" DATE,
    "alamat" TEXT,
    "telepon" TEXT,
    "status" "StatusSiswa" NOT NULL DEFAULT 'AKTIF',
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Siswa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaliMurid" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "userId" TEXT,
    "nama" TEXT NOT NULL,
    "hubungan" TEXT,
    "telepon" TEXT,
    "email" TEXT,
    "alamat" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WaliMurid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PenempatanSiswa" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "rombelId" TEXT NOT NULL,
    "tahunAjaranId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PenempatanSiswa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PengampuMapel" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "guruId" TEXT NOT NULL,
    "mataPelajaranId" TEXT NOT NULL,
    "rombelId" TEXT NOT NULL,
    "tahunAjaranId" TEXT NOT NULL,
    "semesterId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PengampuMapel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT,
    "userId" TEXT,
    "aksi" TEXT NOT NULL,
    "entitas" TEXT NOT NULL,
    "entitasId" TEXT,
    "detail" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Madrasah_slug_key" ON "Madrasah"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Madrasah_npsn_key" ON "Madrasah"("npsn");

-- CreateIndex
CREATE INDEX "Membership_madrasahId_idx" ON "Membership"("madrasahId");

-- CreateIndex
CREATE INDEX "Membership_userId_idx" ON "Membership"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_madrasahId_role_key" ON "Membership"("userId", "madrasahId", "role");

-- CreateIndex
CREATE INDEX "TahunAjaran_madrasahId_isAktif_idx" ON "TahunAjaran"("madrasahId", "isAktif");

-- CreateIndex
CREATE UNIQUE INDEX "TahunAjaran_madrasahId_nama_key" ON "TahunAjaran"("madrasahId", "nama");

-- CreateIndex
CREATE INDEX "Semester_madrasahId_isAktif_idx" ON "Semester"("madrasahId", "isAktif");

-- CreateIndex
CREATE UNIQUE INDEX "Semester_tahunAjaranId_tipe_key" ON "Semester"("tahunAjaranId", "tipe");

-- CreateIndex
CREATE INDEX "Jenjang_madrasahId_idx" ON "Jenjang"("madrasahId");

-- CreateIndex
CREATE UNIQUE INDEX "Jenjang_madrasahId_kode_key" ON "Jenjang"("madrasahId", "kode");

-- CreateIndex
CREATE INDEX "Tingkat_madrasahId_idx" ON "Tingkat"("madrasahId");

-- CreateIndex
CREATE UNIQUE INDEX "Tingkat_jenjangId_nama_key" ON "Tingkat"("jenjangId", "nama");

-- CreateIndex
CREATE INDEX "Rombel_madrasahId_tahunAjaranId_idx" ON "Rombel"("madrasahId", "tahunAjaranId");

-- CreateIndex
CREATE UNIQUE INDEX "Rombel_madrasahId_tahunAjaranId_tingkatId_nama_key" ON "Rombel"("madrasahId", "tahunAjaranId", "tingkatId", "nama");

-- CreateIndex
CREATE INDEX "MataPelajaran_madrasahId_idx" ON "MataPelajaran"("madrasahId");

-- CreateIndex
CREATE UNIQUE INDEX "MataPelajaran_madrasahId_kode_key" ON "MataPelajaran"("madrasahId", "kode");

-- CreateIndex
CREATE INDEX "Guru_madrasahId_idx" ON "Guru"("madrasahId");

-- CreateIndex
CREATE INDEX "Guru_userId_idx" ON "Guru"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Guru_madrasahId_nip_key" ON "Guru"("madrasahId", "nip");

-- CreateIndex
CREATE INDEX "Siswa_madrasahId_status_idx" ON "Siswa"("madrasahId", "status");

-- CreateIndex
CREATE INDEX "Siswa_userId_idx" ON "Siswa"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Siswa_madrasahId_nis_key" ON "Siswa"("madrasahId", "nis");

-- CreateIndex
CREATE UNIQUE INDEX "Siswa_madrasahId_nisn_key" ON "Siswa"("madrasahId", "nisn");

-- CreateIndex
CREATE INDEX "WaliMurid_madrasahId_idx" ON "WaliMurid"("madrasahId");

-- CreateIndex
CREATE INDEX "WaliMurid_siswaId_idx" ON "WaliMurid"("siswaId");

-- CreateIndex
CREATE INDEX "WaliMurid_userId_idx" ON "WaliMurid"("userId");

-- CreateIndex
CREATE INDEX "PenempatanSiswa_madrasahId_rombelId_idx" ON "PenempatanSiswa"("madrasahId", "rombelId");

-- CreateIndex
CREATE UNIQUE INDEX "PenempatanSiswa_siswaId_tahunAjaranId_key" ON "PenempatanSiswa"("siswaId", "tahunAjaranId");

-- CreateIndex
CREATE INDEX "PengampuMapel_madrasahId_tahunAjaranId_idx" ON "PengampuMapel"("madrasahId", "tahunAjaranId");

-- CreateIndex
CREATE UNIQUE INDEX "PengampuMapel_guruId_mataPelajaranId_rombelId_tahunAjaranId_key" ON "PengampuMapel"("guruId", "mataPelajaranId", "rombelId", "tahunAjaranId");

-- CreateIndex
CREATE INDEX "AuditLog_madrasahId_createdAt_idx" ON "AuditLog"("madrasahId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TahunAjaran" ADD CONSTRAINT "TahunAjaran_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Semester" ADD CONSTRAINT "Semester_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Semester" ADD CONSTRAINT "Semester_tahunAjaranId_fkey" FOREIGN KEY ("tahunAjaranId") REFERENCES "TahunAjaran"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Jenjang" ADD CONSTRAINT "Jenjang_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tingkat" ADD CONSTRAINT "Tingkat_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tingkat" ADD CONSTRAINT "Tingkat_jenjangId_fkey" FOREIGN KEY ("jenjangId") REFERENCES "Jenjang"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rombel" ADD CONSTRAINT "Rombel_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rombel" ADD CONSTRAINT "Rombel_tingkatId_fkey" FOREIGN KEY ("tingkatId") REFERENCES "Tingkat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rombel" ADD CONSTRAINT "Rombel_tahunAjaranId_fkey" FOREIGN KEY ("tahunAjaranId") REFERENCES "TahunAjaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rombel" ADD CONSTRAINT "Rombel_waliKelasId_fkey" FOREIGN KEY ("waliKelasId") REFERENCES "Guru"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MataPelajaran" ADD CONSTRAINT "MataPelajaran_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Guru" ADD CONSTRAINT "Guru_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Guru" ADD CONSTRAINT "Guru_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Siswa" ADD CONSTRAINT "Siswa_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Siswa" ADD CONSTRAINT "Siswa_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaliMurid" ADD CONSTRAINT "WaliMurid_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaliMurid" ADD CONSTRAINT "WaliMurid_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaliMurid" ADD CONSTRAINT "WaliMurid_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PenempatanSiswa" ADD CONSTRAINT "PenempatanSiswa_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PenempatanSiswa" ADD CONSTRAINT "PenempatanSiswa_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PenempatanSiswa" ADD CONSTRAINT "PenempatanSiswa_rombelId_fkey" FOREIGN KEY ("rombelId") REFERENCES "Rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PenempatanSiswa" ADD CONSTRAINT "PenempatanSiswa_tahunAjaranId_fkey" FOREIGN KEY ("tahunAjaranId") REFERENCES "TahunAjaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengampuMapel" ADD CONSTRAINT "PengampuMapel_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengampuMapel" ADD CONSTRAINT "PengampuMapel_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengampuMapel" ADD CONSTRAINT "PengampuMapel_mataPelajaranId_fkey" FOREIGN KEY ("mataPelajaranId") REFERENCES "MataPelajaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengampuMapel" ADD CONSTRAINT "PengampuMapel_rombelId_fkey" FOREIGN KEY ("rombelId") REFERENCES "Rombel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengampuMapel" ADD CONSTRAINT "PengampuMapel_tahunAjaranId_fkey" FOREIGN KEY ("tahunAjaranId") REFERENCES "TahunAjaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengampuMapel" ADD CONSTRAINT "PengampuMapel_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "Semester"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

