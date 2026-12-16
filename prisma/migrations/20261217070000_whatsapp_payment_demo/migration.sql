-- Add-on Tahap 2: Notifikasi WhatsApp tanpa API Meta (antrean manual
-- wa.me) + Payment SPP demo/manual (pengajuan + persetujuan bendahara).
-- Tidak ada gateway tidak resmi, tidak ada API key, tidak ada uang
-- sungguhan yang berpindah lewat aplikasi pada tahap ini.

-- AlterTable: nomor WhatsApp eksplisit (telepon lama tetap ada sebagai
-- cadangan; antrean memprioritaskan noWhatsApp).
ALTER TABLE "Siswa" ADD COLUMN "noWhatsApp" TEXT;
ALTER TABLE "WaliMurid" ADD COLUMN "noWhatsApp" TEXT;
ALTER TABLE "PendaftarPPDB" ADD COLUMN "noWhatsAppWali" TEXT;

-- Backfill nomor WA dari telepon lama bila bentuknya nomor seluler
-- Indonesia yang valid setelah normalisasi 08.../8.../+62... -> 628...
UPDATE "Siswa" SET "noWhatsApp" = CASE
  WHEN regexp_replace("telepon", '\D', '', 'g') LIKE '0%' THEN '62' || substring(regexp_replace("telepon", '\D', '', 'g') from 2)
  WHEN regexp_replace("telepon", '\D', '', 'g') LIKE '8%' THEN '62' || regexp_replace("telepon", '\D', '', 'g')
  ELSE regexp_replace("telepon", '\D', '', 'g')
END
WHERE "telepon" IS NOT NULL
  AND (CASE
    WHEN regexp_replace("telepon", '\D', '', 'g') LIKE '0%' THEN '62' || substring(regexp_replace("telepon", '\D', '', 'g') from 2)
    WHEN regexp_replace("telepon", '\D', '', 'g') LIKE '8%' THEN '62' || regexp_replace("telepon", '\D', '', 'g')
    ELSE regexp_replace("telepon", '\D', '', 'g')
  END) ~ '^628[0-9]{7,12}$';

UPDATE "WaliMurid" SET "noWhatsApp" = CASE
  WHEN regexp_replace("telepon", '\D', '', 'g') LIKE '0%' THEN '62' || substring(regexp_replace("telepon", '\D', '', 'g') from 2)
  WHEN regexp_replace("telepon", '\D', '', 'g') LIKE '8%' THEN '62' || regexp_replace("telepon", '\D', '', 'g')
  ELSE regexp_replace("telepon", '\D', '', 'g')
END
WHERE "telepon" IS NOT NULL
  AND (CASE
    WHEN regexp_replace("telepon", '\D', '', 'g') LIKE '0%' THEN '62' || substring(regexp_replace("telepon", '\D', '', 'g') from 2)
    WHEN regexp_replace("telepon", '\D', '', 'g') LIKE '8%' THEN '62' || regexp_replace("telepon", '\D', '', 'g')
    ELSE regexp_replace("telepon", '\D', '', 'g')
  END) ~ '^628[0-9]{7,12}$';

UPDATE "PendaftarPPDB" SET "noWhatsAppWali" = CASE
  WHEN regexp_replace("teleponWali", '\D', '', 'g') LIKE '0%' THEN '62' || substring(regexp_replace("teleponWali", '\D', '', 'g') from 2)
  WHEN regexp_replace("teleponWali", '\D', '', 'g') LIKE '8%' THEN '62' || regexp_replace("teleponWali", '\D', '', 'g')
  ELSE regexp_replace("teleponWali", '\D', '', 'g')
END
WHERE (CASE
    WHEN regexp_replace("teleponWali", '\D', '', 'g') LIKE '0%' THEN '62' || substring(regexp_replace("teleponWali", '\D', '', 'g') from 2)
    WHEN regexp_replace("teleponWali", '\D', '', 'g') LIKE '8%' THEN '62' || regexp_replace("teleponWali", '\D', '', 'g')
    ELSE regexp_replace("teleponWali", '\D', '', 'g')
  END) ~ '^628[0-9]{7,12}$';

-- CreateEnum
CREATE TYPE "JenisNotifikasiWhatsApp" AS ENUM ('TAGIHAN_SPP', 'PEMBAYARAN_DITERIMA', 'PENGUMUMAN', 'PPDB_DITERIMA', 'ABSENSI_ALPA');

-- CreateEnum
CREATE TYPE "StatusAntreanWhatsApp" AS ENUM ('MENUNGGU', 'TERKIRIM', 'GAGAL');

-- CreateEnum
CREATE TYPE "MetodePengajuanPembayaran" AS ENUM ('TRANSFER_MANUAL', 'QRIS_DEMO', 'VA_DEMO');

-- CreateEnum
CREATE TYPE "StatusPengajuanPembayaran" AS ENUM ('MENUNGGU', 'DISETUJUI', 'DITOLAK');

-- CreateTable
CREATE TABLE "TemplatePesanWhatsApp" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "jenis" "JenisNotifikasiWhatsApp" NOT NULL,
    "isi" TEXT NOT NULL,
    "diubahOlehId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TemplatePesanWhatsApp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AntreanNotifikasiWhatsApp" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "jenis" "JenisNotifikasiWhatsApp" NOT NULL,
    "status" "StatusAntreanWhatsApp" NOT NULL DEFAULT 'MENUNGGU',
    "namaPenerima" TEXT NOT NULL,
    "nomorWhatsApp" TEXT NOT NULL,
    "isiPesan" TEXT NOT NULL,
    "siswaId" TEXT,
    "waliMuridId" TEXT,
    "pendaftarPPDBId" TEXT,
    "rombelId" TEXT,
    "tagihanId" TEXT,
    "pembayaranId" TEXT,
    "pengumumanId" TEXT,
    "tanggalReferensi" DATE,
    "dibuatOlehId" TEXT,
    "ditandaiOlehId" TEXT,
    "ditandaiAt" TIMESTAMP(3),
    "catatanGagal" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AntreanNotifikasiWhatsApp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PengajuanPembayaran" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "tagihanId" TEXT NOT NULL,
    "siswaId" TEXT NOT NULL,
    "pengajuUserId" TEXT NOT NULL,
    "nominal" INTEGER NOT NULL,
    "metode" "MetodePengajuanPembayaran" NOT NULL,
    "kodeDemo" TEXT,
    "catatanPengaju" TEXT,
    "buktiBerkasId" TEXT,
    "status" "StatusPengajuanPembayaran" NOT NULL DEFAULT 'MENUNGGU',
    "peninjauId" TEXT,
    "ditinjauAt" TIMESTAMP(3),
    "alasanTolak" TEXT,
    "pembayaranId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PengajuanPembayaran_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TemplatePesanWhatsApp_madrasahId_jenis_key" ON "TemplatePesanWhatsApp"("madrasahId", "jenis");
CREATE INDEX "TemplatePesanWhatsApp_madrasahId_idx" ON "TemplatePesanWhatsApp"("madrasahId");
CREATE INDEX "AntreanNotifikasiWhatsApp_madrasahId_status_createdAt_idx" ON "AntreanNotifikasiWhatsApp"("madrasahId", "status", "createdAt");
CREATE INDEX "AntreanNotifikasiWhatsApp_madrasahId_jenis_status_idx" ON "AntreanNotifikasiWhatsApp"("madrasahId", "jenis", "status");
CREATE INDEX "AntreanNotifikasiWhatsApp_madrasahId_rombelId_status_idx" ON "AntreanNotifikasiWhatsApp"("madrasahId", "rombelId", "status");
CREATE INDEX "AntreanNotifikasiWhatsApp_siswaId_idx" ON "AntreanNotifikasiWhatsApp"("siswaId");
CREATE INDEX "AntreanNotifikasiWhatsApp_tagihanId_idx" ON "AntreanNotifikasiWhatsApp"("tagihanId");
CREATE INDEX "AntreanNotifikasiWhatsApp_pendaftarPPDBId_idx" ON "AntreanNotifikasiWhatsApp"("pendaftarPPDBId");
CREATE UNIQUE INDEX "PengajuanPembayaran_buktiBerkasId_key" ON "PengajuanPembayaran"("buktiBerkasId");
CREATE UNIQUE INDEX "PengajuanPembayaran_pembayaranId_key" ON "PengajuanPembayaran"("pembayaranId");
CREATE INDEX "PengajuanPembayaran_madrasahId_status_createdAt_idx" ON "PengajuanPembayaran"("madrasahId", "status", "createdAt");
CREATE INDEX "PengajuanPembayaran_madrasahId_siswaId_idx" ON "PengajuanPembayaran"("madrasahId", "siswaId");
CREATE INDEX "PengajuanPembayaran_tagihanId_status_idx" ON "PengajuanPembayaran"("tagihanId", "status");

-- AddForeignKey
ALTER TABLE "TemplatePesanWhatsApp" ADD CONSTRAINT "TemplatePesanWhatsApp_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TemplatePesanWhatsApp" ADD CONSTRAINT "TemplatePesanWhatsApp_diubahOlehId_fkey" FOREIGN KEY ("diubahOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AntreanNotifikasiWhatsApp" ADD CONSTRAINT "AntreanNotifikasiWhatsApp_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AntreanNotifikasiWhatsApp" ADD CONSTRAINT "AntreanNotifikasiWhatsApp_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AntreanNotifikasiWhatsApp" ADD CONSTRAINT "AntreanNotifikasiWhatsApp_waliMuridId_fkey" FOREIGN KEY ("waliMuridId") REFERENCES "WaliMurid"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AntreanNotifikasiWhatsApp" ADD CONSTRAINT "AntreanNotifikasiWhatsApp_pendaftarPPDBId_fkey" FOREIGN KEY ("pendaftarPPDBId") REFERENCES "PendaftarPPDB"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AntreanNotifikasiWhatsApp" ADD CONSTRAINT "AntreanNotifikasiWhatsApp_rombelId_fkey" FOREIGN KEY ("rombelId") REFERENCES "Rombel"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AntreanNotifikasiWhatsApp" ADD CONSTRAINT "AntreanNotifikasiWhatsApp_tagihanId_fkey" FOREIGN KEY ("tagihanId") REFERENCES "Tagihan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AntreanNotifikasiWhatsApp" ADD CONSTRAINT "AntreanNotifikasiWhatsApp_pembayaranId_fkey" FOREIGN KEY ("pembayaranId") REFERENCES "Pembayaran"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AntreanNotifikasiWhatsApp" ADD CONSTRAINT "AntreanNotifikasiWhatsApp_pengumumanId_fkey" FOREIGN KEY ("pengumumanId") REFERENCES "Pengumuman"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AntreanNotifikasiWhatsApp" ADD CONSTRAINT "AntreanNotifikasiWhatsApp_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AntreanNotifikasiWhatsApp" ADD CONSTRAINT "AntreanNotifikasiWhatsApp_ditandaiOlehId_fkey" FOREIGN KEY ("ditandaiOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PengajuanPembayaran" ADD CONSTRAINT "PengajuanPembayaran_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PengajuanPembayaran" ADD CONSTRAINT "PengajuanPembayaran_tagihanId_fkey" FOREIGN KEY ("tagihanId") REFERENCES "Tagihan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PengajuanPembayaran" ADD CONSTRAINT "PengajuanPembayaran_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PengajuanPembayaran" ADD CONSTRAINT "PengajuanPembayaran_pengajuUserId_fkey" FOREIGN KEY ("pengajuUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PengajuanPembayaran" ADD CONSTRAINT "PengajuanPembayaran_peninjauId_fkey" FOREIGN KEY ("peninjauId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PengajuanPembayaran" ADD CONSTRAINT "PengajuanPembayaran_buktiBerkasId_fkey" FOREIGN KEY ("buktiBerkasId") REFERENCES "Berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PengajuanPembayaran" ADD CONSTRAINT "PengajuanPembayaran_pembayaranId_fkey" FOREIGN KEY ("pembayaranId") REFERENCES "Pembayaran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Tenant demo (MI/MTs/MA): aktifkan Notifikasi WhatsApp + Payment SPP
-- demo/manual agar dapat langsung didemokan setelah deploy. Hanya tiga
-- slug demo; tenant pelanggan tidak diubah (operator mengaktifkan per
-- tenant dari konsol operator).
INSERT INTO "MadrasahFitur" ("id", "madrasahId", "kode", "isAktif", "diaktifkanAt", "createdAt", "updatedAt")
SELECT 'fitur-' || m."slug" || '-notifikasi_whatsapp', m."id", 'NOTIFIKASI_WHATSAPP', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" IN ('madrasah-demo', 'madrasah-demo-mts', 'madrasah-demo-ma')
ON CONFLICT ("madrasahId", "kode") DO UPDATE SET "isAktif" = true, "dinonaktifkanAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP;

INSERT INTO "MadrasahFitur" ("id", "madrasahId", "kode", "isAktif", "diaktifkanAt", "createdAt", "updatedAt")
SELECT 'fitur-' || m."slug" || '-payment_gateway_spp', m."id", 'PAYMENT_GATEWAY_SPP', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" IN ('madrasah-demo', 'madrasah-demo-mts', 'madrasah-demo-ma')
ON CONFLICT ("madrasahId", "kode") DO UPDATE SET "isAktif" = true, "dinonaktifkanAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP;

-- Contoh antrean WhatsApp demo: pengingat SPP Siswa Demo Satu (tagihan
-- sebagian Desember 2026) ke Wali Demo bernomor fiktif 0812-0000-0000.
INSERT INTO "AntreanNotifikasiWhatsApp" (
  "id", "madrasahId", "jenis", "status", "namaPenerima", "nomorWhatsApp",
  "isiPesan", "siswaId", "waliMuridId", "rombelId", "tagihanId",
  "createdAt", "updatedAt"
)
SELECT
  'antrean-wa-demo-' || m."slug",
  m."id",
  'TAGIHAN_SPP',
  'MENUNGGU',
  w."nama",
  COALESCE(w."noWhatsApp", '6281200000000'),
  'Assalamu''alaikum Bapak/Ibu ' || w."nama" || '. Kami dari ' || m."nama" ||
    ' mengingatkan tagihan SPP periode Desember 2026 untuk ' || s."nama" ||
    ' sebesar Rp' || (t."nominal" - t."diskon")::text ||
    ', sisa yang belum terbayar Rp' ||
    GREATEST(0, t."nominal" - t."diskon" - COALESCE((
      SELECT SUM(p."jumlah") FROM "Pembayaran" p
      WHERE p."tagihanId" = t."id" AND p."voidedAt" IS NULL
    ), 0))::text ||
    '. (Contoh antrean demo; nomor tujuan fiktif.) Terima kasih.',
  s."id",
  w."id",
  pen."rombelId",
  t."id",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Madrasah" m
JOIN "Siswa" s ON s."madrasahId" = m."id" AND s."nama" = 'Siswa Demo Satu'
JOIN "WaliMurid" w ON w."madrasahId" = m."id" AND w."siswaId" = s."id" AND w."nama" = 'Wali Demo'
JOIN "Tagihan" t ON t."madrasahId" = m."id" AND t."siswaId" = s."id" AND t."periodeLabel" = 'Desember 2026'
LEFT JOIN "PenempatanSiswa" pen ON pen."siswaId" = s."id" AND pen."madrasahId" = m."id"
WHERE m."slug" IN ('madrasah-demo', 'madrasah-demo-mts', 'madrasah-demo-ma')
ON CONFLICT ("id") DO NOTHING;

-- Contoh pengajuan pembayaran demo menunggu persetujuan bendahara:
-- QRIS demo Rp50.000 dari akun wali demo untuk tagihan yang sama.
INSERT INTO "PengajuanPembayaran" (
  "id", "madrasahId", "tagihanId", "siswaId", "pengajuUserId", "nominal",
  "metode", "kodeDemo", "catatanPengaju", "status", "createdAt", "updatedAt"
)
SELECT
  'pengajuan-demo-' || m."slug",
  m."id",
  t."id",
  s."id",
  u."id",
  50000,
  'QRIS_DEMO',
  'QRIS-DEMO-CONTOH01',
  'Contoh pengajuan demo dari portal wali (simulasi QRIS demo, bukan pembayaran nyata).',
  'MENUNGGU',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Madrasah" m
JOIN "Siswa" s ON s."madrasahId" = m."id" AND s."nama" = 'Siswa Demo Satu'
JOIN "Tagihan" t ON t."madrasahId" = m."id" AND t."siswaId" = s."id" AND t."periodeLabel" = 'Desember 2026'
JOIN "WaliMurid" w ON w."madrasahId" = m."id" AND w."siswaId" = s."id" AND w."nama" = 'Wali Demo' AND w."userId" IS NOT NULL
JOIN "User" u ON u."id" = w."userId"
WHERE m."slug" IN ('madrasah-demo', 'madrasah-demo-mts', 'madrasah-demo-ma')
ON CONFLICT ("id") DO NOTHING;
