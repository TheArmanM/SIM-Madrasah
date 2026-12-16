-- Add-on Tahap 3: Domain Khusus (fondasi aman).
-- Pengajuan domain per tenant + bukti kepemilikan DNS TXT +
-- peninjauan operator. Domain terverifikasi belum otomatis melayani
-- pengunjung: operator masih harus menambahkan custom domain manual
-- di project Vercel dan mengaktifkan DOMAIN_KHUSUS_ROUTING=1.

-- CreateEnum
CREATE TYPE "StatusDomainKhusus" AS ENUM ('DIAJUKAN', 'MENUNGGU_DNS', 'TERVERIFIKASI', 'DITOLAK', 'NONAKTIF');

-- CreateTable
CREATE TABLE "DomainKhususMadrasah" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "tokenVerifikasi" TEXT NOT NULL,
    "status" "StatusDomainKhusus" NOT NULL DEFAULT 'DIAJUKAN',
    "verifiedAt" TIMESTAMP(3),
    "catatan" TEXT,
    "diajukanOlehId" TEXT,
    "ditinjauOlehId" TEXT,
    "ditinjauAt" TIMESTAMP(3),
    "terakhirDicekAt" TIMESTAMP(3),
    "hasilCekTerakhir" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DomainKhususMadrasah_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DomainKhususMadrasah_domain_key" ON "DomainKhususMadrasah"("domain");
CREATE INDEX "DomainKhususMadrasah_madrasahId_status_createdAt_idx" ON "DomainKhususMadrasah"("madrasahId", "status", "createdAt");
CREATE INDEX "DomainKhususMadrasah_status_idx" ON "DomainKhususMadrasah"("status");

-- AddForeignKey
ALTER TABLE "DomainKhususMadrasah" ADD CONSTRAINT "DomainKhususMadrasah_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DomainKhususMadrasah" ADD CONSTRAINT "DomainKhususMadrasah_diajukanOlehId_fkey" FOREIGN KEY ("diajukanOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DomainKhususMadrasah" ADD CONSTRAINT "DomainKhususMadrasah_ditinjauOlehId_fkey" FOREIGN KEY ("ditinjauOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Tenant demo (MI/MTs/MA): aktifkan entitlement Domain Khusus agar
-- halaman pengajuan dapat didemokan (status siap diajukan). TIDAK ada
-- baris domain contoh: demo tidak mengklaim domain milik siapa pun.
-- Tenant pelanggan tidak diubah (operator mengaktifkan per tenant).
INSERT INTO "MadrasahFitur" ("id", "madrasahId", "kode", "isAktif", "diaktifkanAt", "createdAt", "updatedAt")
SELECT 'fitur-' || m."slug" || '-domain_khusus', m."id", 'DOMAIN_KHUSUS', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" IN ('madrasah-demo', 'madrasah-demo-mts', 'madrasah-demo-ma')
ON CONFLICT ("madrasahId", "kode") DO UPDATE SET "isAktif" = true, "dinonaktifkanAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP;
