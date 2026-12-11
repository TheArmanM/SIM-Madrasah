-- CreateEnum
CREATE TYPE "PeriodeTagihan" AS ENUM ('BULANAN', 'SEMESTER', 'TAHUNAN', 'SEKALI');

-- CreateEnum
CREATE TYPE "StatusTagihan" AS ENUM ('BELUM_LUNAS', 'SEBAGIAN', 'LUNAS', 'BATAL');

-- CreateEnum
CREATE TYPE "MetodePembayaran" AS ENUM ('TUNAI', 'TRANSFER', 'QRIS', 'LAINNYA');

-- CreateEnum
CREATE TYPE "JenisKas" AS ENUM ('MASUK', 'KELUAR');

-- CreateTable
CREATE TABLE "JenisTagihan" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "nominalDefault" INTEGER NOT NULL,
    "periode" "PeriodeTagihan" NOT NULL DEFAULT 'BULANAN',
    "isAktif" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JenisTagihan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tagihan" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "jenisTagihanId" TEXT NOT NULL,
    "tahunAjaranId" TEXT NOT NULL,
    "periodeLabel" TEXT NOT NULL,
    "nominal" INTEGER NOT NULL,
    "diskon" INTEGER NOT NULL DEFAULT 0,
    "jatuhTempo" DATE,
    "status" "StatusTagihan" NOT NULL DEFAULT 'BELUM_LUNAS',
    "keterangan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tagihan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pembayaran" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "tagihanId" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "metode" "MetodePembayaran" NOT NULL DEFAULT 'TUNAI',
    "keterangan" TEXT,
    "nomorKwitansi" TEXT NOT NULL,
    "dicatatOlehId" TEXT NOT NULL,
    "voidedAt" TIMESTAMP(3),
    "voidReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pembayaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KasTransaksi" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "jenis" "JenisKas" NOT NULL,
    "kategori" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "jumlah" INTEGER NOT NULL,
    "keterangan" TEXT,
    "pembayaranId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KasTransaksi_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JenisTagihan_madrasahId_isAktif_idx" ON "JenisTagihan"("madrasahId", "isAktif");

-- CreateIndex
CREATE UNIQUE INDEX "JenisTagihan_madrasahId_nama_key" ON "JenisTagihan"("madrasahId", "nama");

-- CreateIndex
CREATE INDEX "Tagihan_madrasahId_status_idx" ON "Tagihan"("madrasahId", "status");

-- CreateIndex
CREATE INDEX "Tagihan_madrasahId_periodeLabel_idx" ON "Tagihan"("madrasahId", "periodeLabel");

-- CreateIndex
CREATE INDEX "Tagihan_siswaId_idx" ON "Tagihan"("siswaId");

-- CreateIndex
CREATE UNIQUE INDEX "Tagihan_madrasahId_siswaId_jenisTagihanId_periodeLabel_key" ON "Tagihan"("madrasahId", "siswaId", "jenisTagihanId", "periodeLabel");

-- CreateIndex
CREATE INDEX "Pembayaran_madrasahId_tanggal_idx" ON "Pembayaran"("madrasahId", "tanggal");

-- CreateIndex
CREATE INDEX "Pembayaran_tagihanId_idx" ON "Pembayaran"("tagihanId");

-- CreateIndex
CREATE UNIQUE INDEX "Pembayaran_madrasahId_nomorKwitansi_key" ON "Pembayaran"("madrasahId", "nomorKwitansi");

-- CreateIndex
CREATE UNIQUE INDEX "KasTransaksi_pembayaranId_key" ON "KasTransaksi"("pembayaranId");

-- CreateIndex
CREATE INDEX "KasTransaksi_madrasahId_tanggal_idx" ON "KasTransaksi"("madrasahId", "tanggal");

-- CreateIndex
CREATE INDEX "KasTransaksi_madrasahId_jenis_idx" ON "KasTransaksi"("madrasahId", "jenis");

-- AddForeignKey
ALTER TABLE "JenisTagihan" ADD CONSTRAINT "JenisTagihan_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tagihan" ADD CONSTRAINT "Tagihan_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tagihan" ADD CONSTRAINT "Tagihan_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tagihan" ADD CONSTRAINT "Tagihan_jenisTagihanId_fkey" FOREIGN KEY ("jenisTagihanId") REFERENCES "JenisTagihan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tagihan" ADD CONSTRAINT "Tagihan_tahunAjaranId_fkey" FOREIGN KEY ("tahunAjaranId") REFERENCES "TahunAjaran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pembayaran" ADD CONSTRAINT "Pembayaran_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pembayaran" ADD CONSTRAINT "Pembayaran_tagihanId_fkey" FOREIGN KEY ("tagihanId") REFERENCES "Tagihan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pembayaran" ADD CONSTRAINT "Pembayaran_dicatatOlehId_fkey" FOREIGN KEY ("dicatatOlehId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KasTransaksi" ADD CONSTRAINT "KasTransaksi_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KasTransaksi" ADD CONSTRAINT "KasTransaksi_pembayaranId_fkey" FOREIGN KEY ("pembayaranId") REFERENCES "Pembayaran"("id") ON DELETE CASCADE ON UPDATE CASCADE;

