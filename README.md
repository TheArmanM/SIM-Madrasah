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

Tahap perencanaan. Scaffold aplikasi Tahap 1 menyusul setelah fondasi data dan autentikasi ditetapkan.

## Catatan keamanan

Repository ini publik. Jangan pernah meng-commit data asli siswa/guru, kredensial, atau berkas `.env`. Gunakan `.env.example` untuk contoh konfigurasi tanpa nilai rahasia.
