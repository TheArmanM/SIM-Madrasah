-- CreateEnum
CREATE TYPE "KategoriBerkas" AS ENUM ('PPDB', 'FOTO_SISWA', 'FOTO_GURU', 'ARSIP_SURAT', 'LOGO', 'HERO', 'GALERI', 'BUKTI_BAYAR');

-- CreateEnum
CREATE TYPE "VisibilitasBerkas" AS ENUM ('PRIVAT', 'PUBLIK');

-- CreateEnum
CREATE TYPE "StatusLandingMadrasah" AS ENUM ('DRAF', 'MENUNGGU_PERSETUJUAN', 'TERBIT');

-- CreateTable
CREATE TABLE "Berkas" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "kategori" "KategoriBerkas" NOT NULL,
    "namaAsli" TEXT NOT NULL,
    "namaAman" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "ukuranBytes" INTEGER NOT NULL,
    "visibilitas" "VisibilitasBerkas" NOT NULL DEFAULT 'PRIVAT',
    "keterangan" TEXT,
    "pendaftarPPDBId" TEXT,
    "siswaId" TEXT,
    "guruId" TEXT,
    "suratId" TEXT,
    "diunggahOlehId" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Berkas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BerkasIsi" (
    "berkasId" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "checksumSha256" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BerkasIsi_pkey" PRIMARY KEY ("berkasId")
);

-- CreateTable
CREATE TABLE "LandingMadrasah" (
    "id" TEXT NOT NULL,
    "madrasahId" TEXT NOT NULL,
    "status" "StatusLandingMadrasah" NOT NULL DEFAULT 'DRAF',
    "warnaAksen" TEXT NOT NULL DEFAULT 'EMERALD',
    "logoBerkasId" TEXT,
    "heroBerkasId" TEXT,
    "sambutanKepala" TEXT,
    "namaKepala" TEXT,
    "profil" TEXT,
    "visi" TEXT,
    "misi" TEXT,
    "program" TEXT,
    "fasilitas" TEXT,
    "kontak" TEXT,
    "alamat" TEXT,
    "tautanPeta" TEXT,
    "beritaJudul" TEXT,
    "beritaIsi" TEXT,
    "diajukanAt" TIMESTAMP(3),
    "diajukanOlehId" TEXT,
    "disetujuiAt" TIMESTAMP(3),
    "disetujuiOlehId" TEXT,
    "catatanPenolakan" TEXT,
    "diterbitkanAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LandingMadrasah_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LandingGaleri" (
    "id" TEXT NOT NULL,
    "landingMadrasahId" TEXT NOT NULL,
    "berkasId" TEXT NOT NULL,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "keterangan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LandingGaleri_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Berkas_madrasahId_kategori_createdAt_idx" ON "Berkas"("madrasahId", "kategori", "createdAt");

-- CreateIndex
CREATE INDEX "Berkas_madrasahId_visibilitas_idx" ON "Berkas"("madrasahId", "visibilitas");

-- CreateIndex
CREATE INDEX "Berkas_pendaftarPPDBId_idx" ON "Berkas"("pendaftarPPDBId");

-- CreateIndex
CREATE INDEX "Berkas_siswaId_idx" ON "Berkas"("siswaId");

-- CreateIndex
CREATE INDEX "Berkas_guruId_idx" ON "Berkas"("guruId");

-- CreateIndex
CREATE INDEX "Berkas_suratId_idx" ON "Berkas"("suratId");

-- CreateIndex
CREATE INDEX "BerkasIsi_madrasahId_idx" ON "BerkasIsi"("madrasahId");

-- CreateIndex
CREATE UNIQUE INDEX "LandingMadrasah_madrasahId_key" ON "LandingMadrasah"("madrasahId");

-- CreateIndex
CREATE INDEX "LandingMadrasah_status_idx" ON "LandingMadrasah"("status");

-- CreateIndex
CREATE INDEX "LandingGaleri_landingMadrasahId_urutan_idx" ON "LandingGaleri"("landingMadrasahId", "urutan");

-- CreateIndex
CREATE INDEX "LandingGaleri_berkasId_idx" ON "LandingGaleri"("berkasId");

-- CreateIndex
CREATE UNIQUE INDEX "LandingGaleri_landingMadrasahId_berkasId_key" ON "LandingGaleri"("landingMadrasahId", "berkasId");

-- AddForeignKey
ALTER TABLE "Berkas" ADD CONSTRAINT "Berkas_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Berkas" ADD CONSTRAINT "Berkas_pendaftarPPDBId_fkey" FOREIGN KEY ("pendaftarPPDBId") REFERENCES "PendaftarPPDB"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Berkas" ADD CONSTRAINT "Berkas_siswaId_fkey" FOREIGN KEY ("siswaId") REFERENCES "Siswa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Berkas" ADD CONSTRAINT "Berkas_guruId_fkey" FOREIGN KEY ("guruId") REFERENCES "Guru"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Berkas" ADD CONSTRAINT "Berkas_suratId_fkey" FOREIGN KEY ("suratId") REFERENCES "Surat"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Berkas" ADD CONSTRAINT "Berkas_diunggahOlehId_fkey" FOREIGN KEY ("diunggahOlehId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BerkasIsi" ADD CONSTRAINT "BerkasIsi_berkasId_fkey" FOREIGN KEY ("berkasId") REFERENCES "Berkas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BerkasIsi" ADD CONSTRAINT "BerkasIsi_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandingMadrasah" ADD CONSTRAINT "LandingMadrasah_madrasahId_fkey" FOREIGN KEY ("madrasahId") REFERENCES "Madrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandingMadrasah" ADD CONSTRAINT "LandingMadrasah_logoBerkasId_fkey" FOREIGN KEY ("logoBerkasId") REFERENCES "Berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandingMadrasah" ADD CONSTRAINT "LandingMadrasah_heroBerkasId_fkey" FOREIGN KEY ("heroBerkasId") REFERENCES "Berkas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandingMadrasah" ADD CONSTRAINT "LandingMadrasah_diajukanOlehId_fkey" FOREIGN KEY ("diajukanOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandingMadrasah" ADD CONSTRAINT "LandingMadrasah_disetujuiOlehId_fkey" FOREIGN KEY ("disetujuiOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandingGaleri" ADD CONSTRAINT "LandingGaleri_landingMadrasahId_fkey" FOREIGN KEY ("landingMadrasahId") REFERENCES "LandingMadrasah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LandingGaleri" ADD CONSTRAINT "LandingGaleri_berkasId_fkey" FOREIGN KEY ("berkasId") REFERENCES "Berkas"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Tenant demo (MI/MTs/MA): aktifkan add-on Upload Berkas & Foto dan
-- Landing Page Madrasah, serta terbitkan landing contoh sesuai jenjang
-- agar dapat langsung didemokan setelah deploy. Hanya menyentuh tiga
-- slug demo yang sudah ada; tenant pelanggan tidak diubah. Isi sama
-- dengan generator demo di src/lib/demo-tenant.ts (create-only di sana,
-- ON CONFLICT DO NOTHING di sini agar editan admin demo tidak tertimpa).
INSERT INTO "MadrasahFitur" ("id", "madrasahId", "kode", "isAktif", "diaktifkanAt", "createdAt", "updatedAt")
SELECT 'fitur-madrasah-demo-upload_berkas', m."id", 'UPLOAD_BERKAS', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" = 'madrasah-demo'
ON CONFLICT ("madrasahId", "kode") DO UPDATE SET "isAktif" = true, "dinonaktifkanAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP;
INSERT INTO "MadrasahFitur" ("id", "madrasahId", "kode", "isAktif", "diaktifkanAt", "createdAt", "updatedAt")
SELECT 'fitur-madrasah-demo-landing_page_madrasah', m."id", 'LANDING_PAGE_MADRASAH', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" = 'madrasah-demo'
ON CONFLICT ("madrasahId", "kode") DO UPDATE SET "isAktif" = true, "dinonaktifkanAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP;
INSERT INTO "LandingMadrasah" ("id", "madrasahId", "status", "warnaAksen", "sambutanKepala", "namaKepala", "profil", "visi", "misi", "program", "fasilitas", "kontak", "alamat", "beritaJudul", "beritaIsi", "diterbitkanAt", "createdAt", "updatedAt")
SELECT 'landing-madrasah-demo', m."id", 'TERBIT', 'EMERALD', 'Assalamu''alaikum warahmatullahi wabarakatuh. Selamat datang di Madrasah Demo MI. Kami mendampingi anak kelas 1-6 tumbuh ceria, berakhlak, dan gemar belajar Al-Qur''an sejak dini. Ini adalah madrasah contoh untuk demo SIM Madrasah.', 'Kepala Madrasah Demo MI', 'Madrasah Demo MI adalah madrasah ibtidaiyah contoh dengan kelas 1 sampai 6. Pembelajaran memadukan kurikulum umum dan keagamaan dengan pembiasaan ibadah, tahfiz juz 30, dan kegiatan bermain sambil belajar yang aman untuk anak.', 'Terwujudnya peserta didik kelas 1-6 yang berakhlak mulia, cerdas, mandiri, dan cinta Al-Qur''an.', 'Membiasakan salat, doa harian, dan adab sejak kelas 1
Menguatkan baca-tulis-hitung dan literasi anak
Menghafal juz 30 dengan metode menyenangkan
Membangun kemitraan erat dengan orang tua', 'Tahfiz Juz 30
Pembiasaan Ibadah & Adab
Literasi dan Numerasi Dasar
Ekstrakurikuler Pramuka & Seni Islami', 'Ruang kelas 1-6
Perpustakaan anak
Musholla
Lapangan bermain
Ruang UKS', 'Telepon/WhatsApp: 0812-0000-0000
Email: demo@sim-madrasah.my.id', 'Jl. Pendidikan Contoh No. 1 (alamat demo)', 'PPDB Madrasah Demo MI Dibuka', 'Pendaftaran peserta didik baru kelas 1 Madrasah Demo MI dibuka. Silakan daftar melalui tombol Daftar PPDB di halaman ini, lalu siapkan KK, akta kelahiran, dan pas foto anak untuk verifikasi.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" = 'madrasah-demo'
ON CONFLICT ("madrasahId") DO NOTHING;
INSERT INTO "MadrasahFitur" ("id", "madrasahId", "kode", "isAktif", "diaktifkanAt", "createdAt", "updatedAt")
SELECT 'fitur-madrasah-demo-mts-upload_berkas', m."id", 'UPLOAD_BERKAS', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" = 'madrasah-demo-mts'
ON CONFLICT ("madrasahId", "kode") DO UPDATE SET "isAktif" = true, "dinonaktifkanAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP;
INSERT INTO "MadrasahFitur" ("id", "madrasahId", "kode", "isAktif", "diaktifkanAt", "createdAt", "updatedAt")
SELECT 'fitur-madrasah-demo-mts-landing_page_madrasah', m."id", 'LANDING_PAGE_MADRASAH', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" = 'madrasah-demo-mts'
ON CONFLICT ("madrasahId", "kode") DO UPDATE SET "isAktif" = true, "dinonaktifkanAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP;
INSERT INTO "LandingMadrasah" ("id", "madrasahId", "status", "warnaAksen", "sambutanKepala", "namaKepala", "profil", "visi", "misi", "program", "fasilitas", "kontak", "alamat", "beritaJudul", "beritaIsi", "diterbitkanAt", "createdAt", "updatedAt")
SELECT 'landing-madrasah-demo-mts', m."id", 'TERBIT', 'TEAL', 'Assalamu''alaikum warahmatullahi wabarakatuh. Madrasah Demo MTs menyambut peserta didik kelas 7-9 untuk bertumbuh dalam ilmu, akhlak, dan kemandirian remaja. Ini adalah madrasah contoh untuk demo SIM Madrasah.', 'Kepala Madrasah Demo MTs', 'Madrasah Demo MTs adalah madrasah tsanawiyah contoh dengan kelas 7 sampai 9. Siswa dibina dalam penguasaan sains dan bahasa, tahfiz, serta karakter remaja yang bertanggung jawab menghadapi jenjang berikutnya.', 'Terwujudnya peserta didik kelas 7-9 yang berilmu, berakhlak, terampil berbahasa, dan siap melanjutkan ke jenjang aliyah.', 'Menguatkan matematika, sains, dan bahasa Inggris
Melanjutkan hafalan Al-Qur''an secara bertahap
Membina organisasi siswa dan kepemimpinan
Mendampingi remaja dengan bimbingan konseling', 'Tahfiz & Tahsin
Kelas Bahasa Inggris
Olimpiade Sains & Matematika
OSIM dan Pramuka', 'Ruang kelas 7-9
Laboratorium komputer
Perpustakaan
Masjid madrasah
Lapangan olahraga', 'Telepon/WhatsApp: 0812-0000-0000
Email: demo-mts@sim-madrasah.my.id', 'Jl. Pendidikan Contoh No. 2 (alamat demo)', 'PPDB Madrasah Demo MTs Dibuka', 'Pendaftaran peserta didik baru kelas 7 Madrasah Demo MTs dibuka bagi lulusan MI/SD. Daftar melalui tombol Daftar PPDB, lalu siapkan KK, akta, ijazah/SKL, dan pas foto untuk verifikasi.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" = 'madrasah-demo-mts'
ON CONFLICT ("madrasahId") DO NOTHING;
INSERT INTO "MadrasahFitur" ("id", "madrasahId", "kode", "isAktif", "diaktifkanAt", "createdAt", "updatedAt")
SELECT 'fitur-madrasah-demo-ma-upload_berkas', m."id", 'UPLOAD_BERKAS', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" = 'madrasah-demo-ma'
ON CONFLICT ("madrasahId", "kode") DO UPDATE SET "isAktif" = true, "dinonaktifkanAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP;
INSERT INTO "MadrasahFitur" ("id", "madrasahId", "kode", "isAktif", "diaktifkanAt", "createdAt", "updatedAt")
SELECT 'fitur-madrasah-demo-ma-landing_page_madrasah', m."id", 'LANDING_PAGE_MADRASAH', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" = 'madrasah-demo-ma'
ON CONFLICT ("madrasahId", "kode") DO UPDATE SET "isAktif" = true, "dinonaktifkanAt" = NULL, "updatedAt" = CURRENT_TIMESTAMP;
INSERT INTO "LandingMadrasah" ("id", "madrasahId", "status", "warnaAksen", "sambutanKepala", "namaKepala", "profil", "visi", "misi", "program", "fasilitas", "kontak", "alamat", "beritaJudul", "beritaIsi", "diterbitkanAt", "createdAt", "updatedAt")
SELECT 'landing-madrasah-demo-ma', m."id", 'TERBIT', 'NAVY', 'Assalamu''alaikum warahmatullahi wabarakatuh. Madrasah Demo MA menyiapkan siswa kelas 10-12 menuju perguruan tinggi dan dunia kerja dengan fondasi keislaman yang kokoh. Ini adalah madrasah contoh untuk demo SIM Madrasah.', 'Kepala Madrasah Demo MA', 'Madrasah Demo MA adalah madrasah aliyah contoh dengan kelas 10 sampai 12. Pembelajaran menekankan pendalaman fikih dan ilmu agama, persiapan UTBK dan beasiswa, serta riset dan karya tulis siswa.', 'Terwujudnya lulusan kelas 10-12 yang alim, cendekia, berkarakter, dan siap bersaing di perguruan tinggi.', 'Mendalami fikih, tafsir, dan bahasa Arab
Menyiapkan siswa menghadapi seleksi perguruan tinggi
Mengembangkan riset dan literasi akademik
Membina kepemimpinan dan pengabdian masyarakat', 'Pendalaman Fikih & Kitab
Persiapan UTBK dan Beasiswa
Riset & Karya Tulis Ilmiah
Tahfiz Lanjutan', 'Ruang kelas 10-12
Laboratorium sains & komputer
Perpustakaan
Masjid madrasah
Aula serbaguna', 'Telepon/WhatsApp: 0812-0000-0000
Email: demo-ma@sim-madrasah.my.id', 'Jl. Pendidikan Contoh No. 3 (alamat demo)', 'PPDB Madrasah Demo MA Dibuka', 'Pendaftaran peserta didik baru kelas 10 Madrasah Demo MA dibuka bagi lulusan MTs/SMP. Daftar melalui tombol Daftar PPDB, lalu siapkan KK, akta, ijazah/SKL, dan pas foto untuk verifikasi.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Madrasah" m WHERE m."slug" = 'madrasah-demo-ma'
ON CONFLICT ("madrasahId") DO NOTHING;

