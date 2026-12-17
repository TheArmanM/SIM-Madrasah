-- SIM Sekolah: tambah jenjang umum SD/SMP/SMA/SMK ke semua tenant
-- existing sebagai baris nonaktif (operator yang mengaktifkan), dan
-- pilihan template landing tenant. Data tenant/demo tidak diubah
-- selain baris jenjang baru nonaktif + urutan jenjang diselaraskan.
ALTER TABLE "LandingMadrasah" ADD COLUMN "template" TEXT NOT NULL DEFAULT 'STANDAR';

INSERT INTO "Jenjang" ("id", "madrasahId", "kode", "nama", "urutan", "isAktif", "createdAt", "updatedAt")
SELECT
  'jenjang-' || md5(m."id" || '-' || j."kode"),
  m."id",
  j."kode",
  j."nama",
  j."urutan",
  false,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Madrasah" m
CROSS JOIN (VALUES
  ('SD', 'Sekolah Dasar', 2),
  ('SMP', 'Sekolah Menengah Pertama', 4),
  ('SMA', 'Sekolah Menengah Atas', 6),
  ('SMK', 'Sekolah Menengah Kejuruan', 7)
) AS j("kode", "nama", "urutan")
WHERE NOT EXISTS (
  SELECT 1 FROM "Jenjang" existing
  WHERE existing."madrasahId" = m."id" AND existing."kode" = j."kode"
);

UPDATE "Jenjang" SET "urutan" = CASE "kode"
  WHEN 'RA' THEN 1
  WHEN 'SD' THEN 2
  WHEN 'MI' THEN 3
  WHEN 'SMP' THEN 4
  WHEN 'MTs' THEN 5
  WHEN 'SMA' THEN 6
  WHEN 'SMK' THEN 7
  WHEN 'MA' THEN 8
  WHEN 'MAK' THEN 9
  ELSE "urutan"
END;

-- Tenant demo menampilkan template premium sebagai contoh penjualan.
UPDATE "LandingMadrasah" l
SET "template" = 'PREMIUM'
FROM "Madrasah" m
WHERE l."madrasahId" = m."id"
  AND m."slug" IN ('madrasah-demo', 'madrasah-demo-mts', 'madrasah-demo-ma');
