# Blueprint SIM Madrasah

Sistem Informasi Manajemen Madrasah multi-tenant untuk semua jenjang (RA, MI, MTs, MA/MAK), dibangun bertahap sampai semua modul selesai.

## Keputusan dasar

- **Repository:** publik, `TheArmanM/SIM-Madrasah`
- **Stack:** Next.js (App Router, TypeScript) + PostgreSQL + Prisma ORM
- **Model:** hybrid — satu platform, data tiap madrasah terpisah dan terisolasi penuh; Kepala Madrasah otoritas tertinggi di madrasahnya, operator platform terbatas
- **Bahasa antarmuka:** Bahasa Indonesia

## Peran pengguna (RBAC)

| Peran | Lingkup |
|---|---|
| Operator Platform | Pendaftaran tenant, status langganan, agregat operasional; tidak membuka isi data tenant tanpa izin bantuan sementara dari Admin/Kepala Madrasah |
| Admin Madrasah | Pengelola satu madrasah: master data, pengguna, pengaturan |
| Kepala Madrasah | Dashboard, persetujuan, laporan |
| Guru / Wali Kelas | Jadwal, absensi, nilai, rapor kelasnya |
| Tata Usaha | PPDB, persuratan, arsip |
| Bendahara | Tagihan SPP, pembayaran, laporan keuangan |
| Pustakawan | Katalog dan sirkulasi perpustakaan |
| Siswa | Jadwal, nilai, tagihan miliknya |
| Wali Murid | Perkembangan, absensi, tagihan anaknya |

Satu pengguna bisa punya peran berbeda di madrasah berbeda (mis. guru di dua madrasah). Keanggotaan dicatat per madrasah, bukan menempel permanen di akun.

## Prinsip arsitektur

1. **Isolasi tenant:** setiap tabel data madrasah punya `madrasah_id`. Semua query wajib terfilter `madrasah_id` dari sesi login, bukan dari input pengguna. Ini aturan keamanan paling penting.
2. **Tahun ajaran & semester** menjadi konteks global: data akademik selalu terikat tahun ajaran aktif, data lama tetap bisa dilihat sebagai arsip.
3. **Jenjang fleksibel:** jenjang (RA/MI/MTs/MA/MAK), tingkat kelas, rombel, mata pelajaran, dan kurikulum adalah data master per madrasah, bukan hard-code.
4. **Audit log:** perubahan data penting (nilai, keuangan, data siswa) tercatat siapa, kapan, nilai lama → baru.
5. **Soft delete** untuk data master; data keuangan tidak pernah dihapus, hanya dibatalkan (void) dengan catatan.
6. **Import/export Excel** untuk data siswa, guru, dan nilai — madrasah hampir selalu mulai dari spreadsheet.

## Modul dan tahapan pembangunan

### Tahap 1 — Fondasi + akademik inti
- Registrasi madrasah (tenant), login, RBAC, audit log
- Master data: tahun ajaran, semester, jenjang, tingkat, rombel, mata pelajaran, ruang
- Data guru & tenaga kependidikan, data siswa, wali murid
- Penempatan siswa ke rombel, wali kelas, guru mapel
- Dashboard per peran

### Tahap 2 — Kegiatan belajar
- Jadwal pelajaran per rombel/guru/ruang + deteksi bentrok
- Absensi siswa (harian & per mapel) dan absensi guru
- Jurnal mengajar guru
- Kalender akademik & pengumuman

### Tahap 3 — Penilaian & rapor
- Komponen nilai (tugas, ulangan, UTS, UAS), KKM per mapel
- Input nilai per rombel, rekap, peringkat (opsional per madrasah)
- Rapor cetak/PDF per semester, termasuk sikap & ekstrakurikuler
- Kenaikan kelas dan kelulusan

### Tahap 4 — PPDB
- Pendaftaran online per madrasah, gelombang & kuota per jenjang
- Verifikasi berkas, seleksi, pengumuman hasil
- Pendaftar diterima otomatis menjadi data siswa

### Tahap 5 — Keuangan
- Jenis tagihan (SPP, uang gedung, kegiatan), tarif per jenjang/rombel
- Tagihan massal per bulan/semester, diskon & beasiswa
- Pembayaran tunai/transfer, kwitansi, tunggakan & pengingat
- Laporan kas masuk/keluar sederhana
- (Opsional, keputusan terpisah: payment gateway)

### Tahap 6 — Perpustakaan, inventaris, persuratan
- Katalog buku, anggota, peminjaman/pengembalian, denda
- Inventaris aset, kondisi, peminjaman barang
- Surat masuk/keluar, nomor surat otomatis, arsip dokumen

### Tahap 7 — Portal & notifikasi
- Portal siswa dan wali murid (nilai, absensi, tagihan)
- Notifikasi dalam aplikasi; email/WhatsApp bila gateway dipilih
- Laporan eksekutif kepala madrasah; konsol operator hanya agregat tenant

## Entitas inti (awal)

`madrasah`, `pengguna`, `keanggotaan` (pengguna × madrasah × peran), `tahun_ajaran`, `semester`, `jenjang`, `tingkat`, `rombel`, `mata_pelajaran`, `guru`, `siswa`, `wali_murid`, `penempatan_siswa`, `pengampu_mapel`, `jadwal`, `absensi`, `komponen_nilai`, `nilai`, `rapor`, `pendaftar_ppdb`, `jenis_tagihan`, `tagihan`, `pembayaran`, `buku`, `peminjaman_buku`, `aset`, `surat`, `audit_log`.

Relasi kunci: siswa terdaftar di satu madrasah, ditempatkan ke rombel per tahun ajaran; nilai terikat siswa × mapel × semester; tagihan terikat siswa × jenis tagihan × periode. Semua entitas operasional membawa `madrasah_id`.

## Alur inti & modul tambahan

Alur inti demo/penjualan: PPDB → data siswa/guru → absensi → SPP →
nilai/rapor → portal wali. Perpustakaan, inventaris, dan persuratan
adalah modul tambahan.

## Keamanan & privasi

- Status langganan per tenant (`UJI_COBA`/`AKTIF`/`NONAKTIF`) diatur
  operator; tenant nonaktif tidak memakai modul operasional/PPDB publik,
  data tidak dihapus, dan Admin/Kepala tetap dapat mengekspor data.
- Izin akses bantuan operator: diberikan Admin/Kepala Madrasah, berbatas
  waktu, dapat dicabut, tercatat audit; operator bantuan tidak mengelola
  pengguna, tidak mengekspor, dan tidak meminta penghapusan tenant.
- Ekspor seluruh data tenant (JSON) oleh Admin/Kepala Madrasah.
- Penghapusan tenant hanya atas permintaan madrasah (kata sandi + slug),
  masa tenggang 30 hari yang dapat dibatalkan; penghapusan permanen oleh
  operator hanya sesudah tenggang lewat berdasarkan permintaan itu.
- Domain resmi `sim-madrasah.my.id` dimiliki pemilik platform dan sedang
  disiapkan; aplikasi direncanakan di `app.sim-madrasah.my.id`.
- Operator dapat menambahkan madrasah baru (tenant + admin awal lewat
  undangan sekali pakai). Semua madrasah mendapat fitur inti yang sama;
  fitur tambahan berbayar diaktifkan per madrasah lewat entitlement
  (`MadrasahFitur`) dalam satu codebase — konfigurasi khusus tenant
  disimpan sebagai data, bukan cabang/fork kode per pelanggan.

- Password di-hash (argon2/bcrypt), sesi aman, rate limit login.
- Otorisasi dicek di server pada setiap aksi, bukan hanya menyembunyikan menu.
- Data pribadi siswa (NIK, KK, tanggal lahir) hanya tampil untuk peran berwenang; repository publik berarti **tidak ada data asli, kredensial, atau `.env` di repo** — hanya `.env.example`.
- Backup database terjadwal sebelum dipakai produksi.

## Keputusan yang masih terbuka

- Hosting aplikasi & database produksi (mis. VPS, Vercel + Neon/Supabase).
- Library autentikasi final.
- Integrasi EMIS Kemenag (umumnya ekspor/impor berkas, bukan API publik).
- Payment gateway dan WhatsApp gateway (berbiaya, diputuskan saat modulnya tiba).
- Model bisnis: gratis, langganan per madrasah, atau per siswa.
