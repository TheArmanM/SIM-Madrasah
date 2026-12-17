# Onboarding Tenant Baru & SOP Singkat

Dokumen ini merangkum checklist yang juga tampil di Konsol Operator dan
dashboard Admin sekolah/madrasah. Istilah "sekolah/madrasah" mengikuti
jenjang tenant: tenant umum (SD/SMP/SMA/SMK) memakai istilah sekolah,
tenant madrasah (RA/MI/MTs/MA/MAK) memakai istilah madrasah.

## Checklist onboarding

### Operator Platform

1. Buat tenant lewat **Tambah Sekolah/Madrasah Baru** di Konsol Operator
   dengan jenjang aktif yang benar, lalu kirim tautan undangan ke Admin
   awal. Admin mengatur kata sandinya sendiri.
2. Aktifkan fitur tambahan sesuai paket lewat Kelola pada daftar tenant
   (landing page, WhatsApp, pembayaran SPP, berkas,
   perpustakaan/inventaris/persuratan, CBT/LMS, domain khusus).
3. **Setup Awal & Tenant Demo** hanya untuk Operator Platform. Setelah
   operator pertama terbentuk, tenant Admin/Kepala tidak dapat membuka
   atau menjalankan setup/demo; jalur bootstrap berkode sekali pakai
   hanya berlaku selagi belum ada operator.

### Admin sekolah/madrasah

Urutan ini tampil sebagai checklist berstatus di dashboard Admin:

1. **Tahun ajaran & semester aktif** — jadwal, absensi, nilai, dan
   tagihan mengikuti konteks ini.
2. **Impor data awal** — impor guru/siswa dari berkas lewat menu Impor
   Data, atau input manual bila jumlahnya sedikit. Periksa hasil impor
   sebelum lanjut.
3. **Kelas, rombel & penempatan siswa** — susun tingkat/rombel pada
   jenjang aktif, tetapkan wali kelas, tempatkan siswa aktif.
4. **Jenis tagihan SPP & tagihan** — buat jenis tagihan, lalu terbitkan
   tagihan per siswa/kelas.
5. **Akun pengguna & portal siswa/wali** — buat akun staf/guru
   seperlunya dan tautkan akun portal ke data siswa/wali. Bendahara dan
   Pustakawan adalah **role khusus lanjutan**: tetap tersedia (Bendahara
   dipertahankan untuk petugas keuangan), tetapi hanya dipakai bila
   memang ada petugasnya.
6. **Ekspor tenant berkala** — lihat SOP backup di bawah.

## SOP backup (apa adanya)

- **Backup otomatis terjadwal belum tersedia.** Jangan menjanjikan atau
  mengandalkannya.
- Admin/Kepala mengunduh **ekspor seluruh data tenant (JSON)** dari menu
  Privasi & Data secara berkala (mis. tiap akhir bulan/semester) dan
  menyimpannya di tempat aman milik sekolah/madrasah.
- Ekspor tetap tersedia saat langganan nonaktif dan tercatat di audit
  log. Unduh ekspor terlebih dahulu sebelum meminta penghapusan tenant.

## SOP reset kata sandi

- Lupa kata sandi staf/guru/siswa/wali: **Admin** meresetnya lewat menu
  Pengguna, lalu menyampaikan kata sandi awal secara aman (tatap muka
  atau kanal pribadi), bukan lewat chat grup.
- Admin sendiri terkunci: hubungi **Operator Platform** untuk verifikasi
  identitas lewat jalur resmi dan bantuan pemulihan. Operator tidak
  membuka isi data tenant tanpa izin bantuan sementara dari
  Admin/Kepala yang tercatat di audit log.
- Kata sandi tidak pernah dikirim lewat chat dan tidak disimpan di
  dokumen bersama.
