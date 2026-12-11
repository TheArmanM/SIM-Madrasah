# SIM Madrasah

Sistem Informasi Manajemen Madrasah multi-tenant untuk semua jenjang (RA, MI, MTs, MA/MAK). Banyak madrasah dapat memakai satu platform, masing-masing dengan akun dan data yang terisolasi.

## Stack

- Next.js (App Router, TypeScript)
- PostgreSQL
- Prisma ORM

## Modul (dibangun bertahap)

1. Fondasi multi-tenant, autentikasi, RBAC, dan master data akademik
2. Jadwal pelajaran, absensi, jurnal mengajar, kalender akademik
3. Penilaian dan rapor
4. PPDB (penerimaan peserta didik baru)
5. Keuangan dan SPP
6. Perpustakaan, inventaris, dan persuratan
7. Portal siswa/wali murid dan notifikasi

Rancangan lengkapnya ada di [docs/blueprint.md](docs/blueprint.md).

## Status

**Tahap 1 (fondasi) selesai di-scaffold:**

- Registrasi madrasah baru + akun admin (`/daftar`), login email/kata sandi
  dengan sesi cookie httpOnly (`/login`)
- RBAC per madrasah (admin, kepala madrasah, guru, tata usaha, bendahara,
  pustakawan, siswa, wali murid) dan dashboard platform untuk super admin
- Master data: tahun ajaran & semester, jenjang/tingkat/rombel, mata
  pelajaran, guru, siswa (termasuk penempatan ke rombel)
- Skema database multi-tenant: semua entitas operasional terfilter
  `madrasahId` dari sesi, plus audit log

Tahap berikutnya: jadwal pelajaran, absensi, dan jurnal mengajar.

## Menjalankan secara lokal

Prasyarat: Node.js 20+ dan PostgreSQL yang berjalan (lokal atau layanan
seperti Neon/Supabase). Untuk Neon, isi `DATABASE_URL` dengan string
pooled (host berakhiran `-pooler`, untuk aplikasi) dan `DIRECT_URL`
dengan string langsung tanpa `-pooler` (untuk migrasi Prisma).

```bash
npm install
cp .env.example .env   # sesuaikan DATABASE_URL dan AUTH_SECRET
npm run db:migrate     # buat tabel dari prisma/schema.prisma
npm run db:seed        # super admin + madrasah demo (password dari env SEED_*)
npm run dev            # http://localhost:3000
```

Perintah lain: `npm run lint`, `npm run build`, `npm run db:studio`.

Akun hasil seed (password wajib diset sendiri lewat env
`SEED_SUPERADMIN_PASSWORD` / `SEED_ADMIN_PASSWORD`, tidak ada password bawaan):

- Super admin: `superadmin@sim-madrasah.local`
- Admin madrasah demo: `admin@demo.sim-madrasah.local`

## Catatan keamanan

Repository ini publik. Jangan pernah meng-commit data asli siswa/guru, kredensial, atau berkas `.env`. Gunakan `.env.example` untuk contoh konfigurasi tanpa nilai rahasia.
