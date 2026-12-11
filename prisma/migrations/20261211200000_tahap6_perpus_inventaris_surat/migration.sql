-- CreateEnum
CREATE TYPE "StatusPeminjamanBuku" AS ENUM ('DIPINJAM', 'DIKEMBALIKAN', 'TERLAMBAT');

-- CreateEnum
CREATE TYPE "KondisiAset" AS ENUM ('BAIK', 'RUSAK_RINGAN', 'RUSAK_BERAT');

-- CreateEnum
CREATE TYPE "JenisSurat" AS ENUM ('MASUK', 'KELUAR');

-- CreateEnum
CREATE TYPE "SifatSurat" AS ENUM ('BIASA', 'PENTING', 'RAHASIA');

-- CreateTable
CREATE TABLE "Buku" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "penulis" TEXT,
    "penerbit" TEXT,
    "tahunTerbit" INTEGER,
    "isbn" TEXT,
    "kategori" TEXT,
    "jumlahEksemplar" INTEGER NOT NULL DEFAULT 1,
    "lokasiRak" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Buku_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeminjamanBuku" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "bukuId" TEXT NOT NULL,
    "siswaId" TEXT,
    "guruId" TEXT,
    "tanggalPinjam" DATE NOT NULL,
    "tanggalJatuhTempo" DATE NOT NULL,
    "tanggalKembali" DATE,
    "status" "StatusPeminjamanBuku" NOT NULL DEFAULT 'DIPINJAM',
    "denda" INTEGER NOT NULL DEFAULT 0,
    "catatan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PeminjamanBuku_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Aset" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "kategori" TEXT,
    "jumlah" INTEGER NOT NULL DEFAULT 1,
    "kondisi" "KondisiAset" NOT NULL DEFAULT 'BAIK',
    "lokasi" TEXT,
    "tahunPerolehan" INTEGER,
    "sumberDana" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Aset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeminjamanAset" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "asetId" TEXT NOT NULL,
    "peminjamNama" TEXT NOT NULL,
    "guruId" TEXT,
    "tanggalPinjam" DATE NOT NULL,
    "tanggalRencanaKembali" DATE,
    "tanggalKembali" DATE,
    "jumlah" INTEGER NOT NULL DEFAULT 1,
    "keperluan" TEXT,
    "kondisiKembali" "KondisiAset",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PeminjamanAset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Surat" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "jenis" "JenisSurat" NOT NULL,
    "nomorSurat" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "perihal" TEXT NOT NULL,
    "pengirim" TEXT,
    "tujuan" TEXT,
    "sifat" "SifatSurat" NOT NULL DEFAULT 'BIASA',
    "ringkasan" TEXT,
    "dicatatOlehId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Surat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Buku_madrasahId_judul_idx" ON "Buku"("madrasahId", "judul");

-- CreateIndex
CREATE INDEX "Buku_madrasahId_kategori_idx" ON "Buku"("madrasahId", "kategori");

-- CreateIndex
CREATE UNIQUE INDEX "Buku_madrasahId_isbn_key" ON "Buku"("madrasahId", "isbn");

-- CreateIndex
CREATE INDEX "PeminjamanBuku_madrasahId_status_idx" ON "PeminjamanBuku"("madrasahId", "status");

-- CreateIndex
CREATE INDEX "PeminjamanBuku_madrasahId_tanggalJatuhTempo_idx" ON "PeminjamanBuku"("madrasahId", "tanggalJatuhTempo");

-- CreateIndex
CREATE INDEX "PeminjamanBuku_bukuId_status_idx" ON "PeminjamanBuku"("bukuId", "status");

-- CreateIndex
CREATE INDEX "PeminjamanBuku_siswaId_idx" ON "PeminjamanBuku"("siswaId");

-- CreateIndex
CREATE INDEX "PeminjamanBuku_guruId_idx" ON "PeminjamanBuku"("guruId");

-- CreateIndex
CREATE INDEX "Aset_madrasahId_kondisi_idx" ON "Aset"("madrasahId", "kondisi");

-- CreateIndex
CREATE INDEX "Aset_madrasahId_nama_idx" ON "Aset"("madrasahId", "nama");

-- CreateIndex
CREATE UNIQUE INDEX "Aset_madrasahId_kode_key" ON "Aset"("madrasahId", "kode");

-- CreateIndex
CREATE INDEX "PeminjamanAset_madrasahId_tanggalKembali_idx" ON "PeminjamanAset"("madrasahId", "tanggalKembali");

-- CreateIndex
CREATE INDEX "PeminjamanAset_asetId_tanggalKembali_idx" ON "PeminjamanAset"("asetId", "tanggalKembali");

-- CreateIndex
CREATE INDEX "PeminjamanAset_guruId_idx" ON "PeminjamanAset"("guruId");

-- CreateIndex
CREATE INDEX "Surat_madrasahId_jenis_tanggal_idx" ON "Surat"("madrasahId", "jenis", "tanggal");

-- CreateIndex
CREATE INDEX "Surat_madrasahId_tanggal_idx" ON "Surat"("madrasahId", "tanggal");

-- CreateIndex
CREATE UNIQUE INDEX "Surat_madrasahId_jenis_nomorSurat_key" ON "Surat"("madrasahId", "jenis", "nomorSurat");

-- AddForeignKey
ALTER TABLE "Buku" ADD CONSTRAINT "Buku_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeminjamanBuku" ADD CONSTRAINT "PeminjamanBuku_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeminjamanBuku" ADD CONSTRAINT "PeminjamanBuku_bukuId_fkey" FOREIGN KEY ("bukuId") REFERENCES "Buku"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeminjamanBuku" ADD CONSTRAINT "PeminjamanBuku_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeminjamanBuku" ADD CONSTRAINT "PeminjamanBuku_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Aset" ADD CONSTRAINT "Aset_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeminjamanAset" ADD CONSTRAINT "PeminjamanAset_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeminjamanAset" ADD CONSTRAINT "PeminjamanAset_asetId_fkey" FOREIGN KEY ("asetId") REFERENCES "Aset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeminjamanAset" ADD CONSTRAINT "PeminjamanAset_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Surat" ADD CONSTRAINT "Surat_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Surat" ADD CONSTRAINT "Surat_dicatatOlehId_fkey" FOREIGN KEY ("dicatatOlehId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

