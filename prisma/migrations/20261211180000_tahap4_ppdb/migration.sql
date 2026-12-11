-- CreateEnum
CREATE TYPE "StatusPendaftarPPDB" AS ENUM ('TERDAFTAR', 'VERIFIKASI', 'DITERIMA', 'DITOLAK', 'CADANGAN', 'DAFTAR_ULANG');

-- CreateTable
CREATE TABLE "GelombangPPDB" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "tahunAjaranId" TEXT NOT NULL,
    "jenjangId" TEXT,
    "nama" TEXT NOT NULL,
    "tanggalMulai" DATE NOT NULL,
    "tanggalSelesai" DATE NOT NULL,
    "kuota" INTEGER NOT NULL,
    "isAktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GelombangPPDB_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PendaftarPPDB" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "gelombangId" TEXT NOT NULL,
    "nomorPendaftaran" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "nisn" TEXT,
    "tanggalLahir" DATE,
    "jenisKelamin" "JenisKelamin",
    "asalSekolah" TEXT,
    "namaWali" TEXT NOT NULL,
    "teleponWali" TEXT NOT NULL,
    "email" TEXT,
    "alamat" TEXT,
    "status" "StatusPendaftarPPDB" NOT NULL DEFAULT 'TERDAFTAR',
    "berkasKk" BOOLEAN NOT NULL DEFAULT false,
    "berkasAkta" BOOLEAN NOT NULL DEFAULT false,
    "berkasIjazah" BOOLEAN NOT NULL DEFAULT false,
    "berkasFoto" BOOLEAN NOT NULL DEFAULT false,
    "catatan" TEXT,
    "siswaId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PendaftarPPDB_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GelombangPPDB_madrasahId_isAktif_idx" ON "GelombangPPDB"("madrasahId", "isAktif");

-- CreateIndex
CREATE INDEX "GelombangPPDB_madrasahId_tahunAjaranId_idx" ON "GelombangPPDB"("madrasahId", "tahunAjaranId");

-- CreateIndex
CREATE UNIQUE INDEX "PendaftarPPDB_siswaId_key" ON "PendaftarPPDB"("siswaId");

-- CreateIndex
CREATE INDEX "PendaftarPPDB_madrasahId_status_idx" ON "PendaftarPPDB"("madrasahId", "status");

-- CreateIndex
CREATE INDEX "PendaftarPPDB_madrasahId_gelombangId_idx" ON "PendaftarPPDB"("madrasahId", "gelombangId");

-- CreateIndex
CREATE UNIQUE INDEX "PendaftarPPDB_madrasahId_nomorPendaftaran_key" ON "PendaftarPPDB"("madrasahId", "nomorPendaftaran");

-- AddForeignKey
ALTER TABLE "GelombangPPDB" ADD CONSTRAINT "GelombangPPDB_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GelombangPPDB" ADD CONSTRAINT "GelombangPPDB_tahunAjaranId_fkey" FOREIGN KEY ("tahunAjaranId") REFERENCES "TahunAjaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GelombangPPDB" ADD CONSTRAINT "GelombangPPDB_jenjangId_fkey" FOREIGN KEY ("jenjangId") REFERENCES "Jenjang"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PendaftarPPDB" ADD CONSTRAINT "PendaftarPPDB_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PendaftarPPDB" ADD CONSTRAINT "PendaftarPPDB_gelombangId_fkey" FOREIGN KEY ("gelombangId") REFERENCES "GelombangPPDB"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PendaftarPPDB" ADD CONSTRAINT "PendaftarPPDB_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

