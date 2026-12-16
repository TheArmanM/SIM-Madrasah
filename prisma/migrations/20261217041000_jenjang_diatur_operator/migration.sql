-- Jenjang aktif ditentukan Operator Platform; admin madrasah hanya
-- mengelola tingkat/rombel pada jenjang aktif tenantnya.
ALTER TABLE "Madrasah" ADD COLUMN "jenjangDiminta" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Madrasah" ADD COLUMN "jenjangDikonfirmasi" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Jenjang" ADD COLUMN "isAktif" BOOLEAN NOT NULL DEFAULT false;

-- Tenant lama: aktifkan jenjang yang terbukti dipakai data yang ada
-- (tingkat/rombel belum terhapus atau gelombang PPDB aktif). Ini membuat
-- tenant contoh lama hanya MA dan tenant demo hanya MI, tanpa menghapus
-- baris jenjang lain atau data historisnya.
UPDATE "Jenjang" j
SET "isAktif" = true
WHERE j."deletedAt" IS NULL
  AND (
    EXISTS (SELECT 1 FROM "Tingkat" t WHERE t."jenjangId" = j.id AND t."deletedAt" IS NULL)
    OR EXISTS (
      SELECT 1 FROM "Rombel" r
      JOIN "Tingkat" t ON t.id = r."tingkatId"
      WHERE t."jenjangId" = j.id AND r."deletedAt" IS NULL
    )
    OR EXISTS (SELECT 1 FROM "GelombangPPDB" g WHERE g."jenjangId" = j.id AND g."isAktif" = true)
  );

-- Tenant lama tanpa bukti pemakaian jenjang apa pun dipertahankan seperti
-- semula (semua jenjang aktif) agar migrasi tidak mengunci tenant yang
-- belum sempat membuat tingkat/rombel; operator dapat mempersempitnya
-- dari konsol operator.
UPDATE "Jenjang" j
SET "isAktif" = true
WHERE j."deletedAt" IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM "Jenjang" aktif
    WHERE aktif."madrasahId" = j."madrasahId" AND aktif."isAktif" = true
  );

UPDATE "Madrasah" m
SET "jenjangDiminta" = COALESCE((
  SELECT array_agg(j."kode" ORDER BY j."urutan")
  FROM "Jenjang" j
  WHERE j."madrasahId" = m.id AND j."isAktif" = true AND j."deletedAt" IS NULL
), ARRAY[]::TEXT[]);

CREATE INDEX "Jenjang_madrasahId_isAktif_idx" ON "Jenjang"("madrasahId", "isAktif");
