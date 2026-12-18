# SIM Sekolah

Sistem Informasi Manajemen Sekolah & Madrasah model hybrid untuk sekolah umum (SD, SMP, SMA, SMK) dan madrasah (RA, MI, MTs, MA/MAK). Banyak sekolah/madrasah memakai satu platform, tetapi setiap tenant memiliki ruang datanya sendiri yang terisolasi dan Kepala Sekolah/Madrasah adalah otoritas tertinggi di lembaganya.

**Brand tunggal:** SIM Sekolah di https://simsekolahku.my.id/ dan aplikasi https://app.simsekolahku.my.id/, untuk sekolah umum maupun madrasah.
Domain lama SIM Madrasah (sim-madrasah.my.id dan app.sim-madrasah.my.id) di-redirect permanen (308) ke domain SIM Sekolah dengan path/query dipertahankan; domain, DNS, dan email Zoho-nya tidak dihapus, dan akun lama (termasuk operator admin@sim-madrasah.my.id) tetap bisa login. Tenant madrasah existing tetap berfungsi dengan tema/istilah yang menyesuaikan di dalam aplikasi.

**Harga:** normal Rp248.000/bulan. Promo Rp148.000/bulan untuk 5 sekolah/madrasah pertama, terkunci selama berlangganan tanpa putus, termasuk fitur inti operasional dan landing page premium tenant (template Modern Sekolah/Madrasah; logo, warna, foto, dan isi dikustom admin, publikasi disetujui kepala). Tanpa coba gratis penuh: demo 10 menit, lalu bulan pertama berbayar dengan pendampingan input data. Berhenti kapan pun tanpa denda, berlaku akhir bulan yang sudah dibayar; data dapat diekspor sampai 30 hari setelah berhenti. Pembayaran SPP saat ini pencatatan/persetujuan manual dan WhatsApp berupa antrean manual wa.me — bukan payment gateway atau pengiriman WhatsApp otomatis.

Alur inti produk: **PPDB → data siswa/guru → absensi → SPP → nilai/rapor → portal wali**. Perpustakaan, inventaris, dan persuratan adalah modul tambahan.

Landing page modern dan dinamis (hero slideshow foto siswa Indonesia,
animasi scroll, preview modul interaktif, FAQ), halaman admin dengan
sidebar emerald berkelompok dan dashboard bergrafik, serta layout
responsif penuh untuk HP (menu hamburger, drawer sidebar, tabel yang
dapat digeser menyamping, form satu kolom, target sentuh besar).
Tipografi memakai Plus Jakarta Sans untuk antarmuka, tabel, form, dan
angka, dengan Fraunces hanya untuk judul besar landing, brand, dan aksen
editorial; keduanya dimuat self-hosted melalui `next/font/google`.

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
8. Penyempurnaan: akun & kata sandi, pengalih madrasah, edit/hapus
   master data, audit log, ekspor CSV

Rancangan lengkapnya ada di [docs/blueprint.md](docs/blueprint.md).

## Status

**Tahap 1 (fondasi) selesai dan teruji di produksi:**

- Registrasi madrasah baru + akun admin (`/daftar`), login email/kata sandi
  dengan sesi cookie httpOnly (`/login`)
- RBAC per madrasah (admin, kepala madrasah, guru, tata usaha, bendahara,
  pustakawan, siswa, wali murid) dan konsol operator platform terbatas (`/operator`)
- Master data: tahun ajaran & semester, kelas & rombel pada jenjang aktif, mata
  pelajaran, guru, siswa (termasuk penempatan ke rombel)
- Skema database multi-tenant: semua entitas operasional terfilter
  `madrasahId` dari sesi, plus audit log

**Tahap 2 (kegiatan belajar) selesai dan teruji di produksi:**

- Jadwal pelajaran per hari untuk tahun ajaran/semester aktif, lengkap
  dengan data ruang dan deteksi bentrok rombel/guru/ruang di server
  (`/jadwal`)
- Absensi siswa per rombel dan absensi guru per tanggal, disimpan massal
  (upsert) dengan rekap per status (`/absensi/siswa`, `/absensi/guru`)
- Jurnal mengajar guru (`/jurnal`) dan kalender akademik/pengumuman
  (`/kalender`)
- Dashboard menampilkan jadwal hari ini, ringkasan absensi, dan agenda
  berikutnya

**Tahap 3 (penilaian & rapor) selesai dan teruji di produksi:**

- KKM per mata pelajaran dan komponen nilai berbobot (tugas, ulangan,
  UTS, UAS, praktik) per rombel/semester aktif (`/nilai`)
- Input nilai massal per komponen dengan rata-rata kelas
  (`/nilai/input`), nilai akhir tertimbang bobot yang dinormalisasi
- Rekap nilai akhir siswa × mata pelajaran beserta peringkat rombel
  (`/nilai/rekap`)
- Rapor semester per siswa: nilai akhir, predikat, KKM, ketuntasan,
  rekap kehadiran, sikap/ekstrakurikuler/catatan wali, siap cetak
  (`/rapor`)
- Kenaikan kelas massal antar-rombel dan penandaan lulus
  (`/rapor/kenaikan`)

**Tahap 4 (PPDB) selesai dan teruji di produksi:**

- Gelombang PPDB per tahun ajaran/jenjang dengan periode dan kuota,
  ringkasan pendaftar per status (`/ppdb`)
- Halaman pendaftaran publik tanpa login per madrasah
  (`/ppdb/<slug-madrasah>`, contoh demo `/ppdb/madrasah-demo`) dengan
  nomor pendaftaran otomatis `PPDB-<tahun>-<urut>`
- Verifikasi berkas (KK, akta, ijazah, foto), catatan, dan ubah status
  pendaftar; penerimaan diblokir bila kuota gelombang penuh dan otomatis
  membuat data siswa + wali murid serta penempatan rombel bila dipilih

**Tahap 5 (keuangan & SPP) selesai dan teruji di produksi:**

- Jenis tagihan (SPP, uang gedung, dll) dengan nominal default dan
  periode (`/keuangan/jenis`)
- Tagihan massal per rombel dengan diskon dan jatuh tempo, yang sudah
  ada dilewati; daftar tagihan terfilter status/rombel/periode dengan
  nominal, terbayar, dan sisa (`/keuangan/tagihan`)
- Pembayaran sebagian/lunas dengan nomor kwitansi otomatis
  `KWT-<tahun>-<urut>`, status tagihan diperbarui, kas masuk tercatat
  otomatis, pembatalan pembayaran (void beralasan) menyesuaikan status
  dan kas (`/keuangan/tagihan/<id>`, `/keuangan/pembayaran`)
- Kwitansi siap cetak lengkap dengan terbilang
  (`/keuangan/kwitansi/<id>`)
- Ringkasan keuangan, tunggakan terbesar, dan buku kas masuk/keluar
  per bulan (`/keuangan`, `/keuangan/kas`); tulis hanya admin &
  bendahara, kepala madrasah dan tata usaha melihat

**Tahap 6 (perpustakaan, inventaris, persuratan) selesai dan teruji di produksi:**

- Katalog buku dengan pencarian dan stok tersedia, peminjaman ke siswa
  atau guru, pengembalian dengan denda keterlambatan otomatis
  Rp1.000/hari (`/perpustakaan`, `/perpustakaan/peminjaman`)
- Inventaris aset berkode unik dengan ringkasan kondisi, peminjaman
  aset tervalidasi jumlah tersedia dan pengembalian berkondisi
  (`/inventaris`, `/inventaris/peminjaman`)
- Agenda surat masuk/keluar terfilter dan dapat dicari, nomor surat
  keluar otomatis bila dikosongkan, ringkasan bulan ini (`/persuratan`)

**Tahap 7 (portal, notifikasi, laporan) selesai dan teruji di produksi:**

- Pengelolaan pengguna oleh admin madrasah: buat akun staf/guru/siswa/
  wali murid, ubah role, aktif/nonaktif, tautan akun portal ke data
  siswa/wali (wali dapat ditautkan ke beberapa anak) (`/pengguna`)
- Portal siswa & wali murid: profil dan rombel, jadwal hari ini,
  rekap kehadiran, nilai per mata pelajaran beserta peringkat, tagihan
  dan tunggakan, pengumuman, dan notifikasi; akun portal diarahkan ke
  portal setelah login dan tidak dapat membuka halaman staf (`/portal`)
- Pengumuman bertarget (semua/guru/siswa/wali) oleh admin, tata usaha,
  dan kepala madrasah, yang otomatis mengirim notifikasi ke penerima
  (`/pengumuman`); notifikasi dalam aplikasi dengan penanda belum
  dibaca di sidebar dan tandai dibaca (`/notifikasi`), termasuk
  notifikasi otomatis saat pembayaran tercatat (ke akun siswa/wali)
  dan pendaftar PPDB diterima (ke admin/tata usaha)
- Laporan eksekutif kepala madrasah/admin: siswa, guru, rombel,
  kehadiran hari ini, tunggakan, kas bulan berjalan, PPDB per status,
  peminjaman aktif, siap cetak (`/laporan`)

**Penyesuaian hybrid (operator terbatas & privasi tenant):**

- Operator platform (`/operator`, rute lama `/admin-platform` dialihkan)
  hanya melihat daftar tenant, agregat operasional, mengatur status
  langganan (`UJI_COBA`/`AKTIF`/`NONAKTIF`), dan menambahkan madrasah
  baru (tenant + jenjang aktif pilihan operator + admin awal lewat tautan undangan
  sekali pakai; admin mengatur kata sandinya sendiri). Operator tanpa membership
  tidak dapat membuka isi data tenant; sesi divalidasi ulang ke database
  pada setiap request sehingga pencabutan akses langsung berlaku.
- Jenjang aktif tenant (SD/SMP/SMA/SMK dan RA/MI/MTs/MA/MAK, boleh lebih dari satu) ditentukan
  Operator Platform saat menambah madrasah dan dapat diubah dari konsol
  operator. Admin madrasah tidak dapat menambah/mengubah jenjang; menu
  **Kelas & Rombel** hanya mengelola tingkat dan rombel pada jenjang aktif,
  dan dropdown/PPDB tenant hanya menampilkan jenjang aktif. Menonaktifkan
  jenjang yang masih punya rombel tahun ajaran aktif, siswa aktif, atau
  gelombang PPDB aktif ditolak; data historis tidak dihapus. Registrasi
  publik `/daftar` hanya mengajukan jenjang — belum aktif sampai operator
  mengonfirmasinya di `/operator`. Tenant contoh lama ter-migrasi ke MA
  saja dan tenant demo ke MI saja (rombel demo 1A).
- Akses bantuan operator hanya lewat izin sementara dari Admin/Kepala
  Madrasah (`/privasi-data`): berbatas waktu (1 jam–3 hari), dapat
  dicabut, dan pemberian/pencabutan/pemakaiannya tercatat di audit log.
  Operator bantuan tidak dapat mengelola pengguna, mengekspor data, atau
  meminta penghapusan tenant.
- Tenant nonaktif tidak dapat memakai modul operasional dan PPDB publik
  ditutup, tetapi data tidak dihapus; Admin/Kepala tetap dapat masuk ke
  halaman privasi untuk ekspor dan pembatalan penghapusan.
- Fitur inti sama untuk semua madrasah. Fitur tambahan berbayar
  (perpustakaan, inventaris, persuratan, upload berkas & foto, landing
  page madrasah, notifikasi WhatsApp tanpa API, payment SPP demo/manual;
  katalog lanjutan: domain khusus) diaktifkan per tenant lewat entitlement `MadrasahFitur`
  yang diatur operator — satu codebase, tanpa fork per pelanggan.
  Modul tambahan yang entitlement-nya nonaktif tidak tampil di menu dan
  ditolak di server. Tenant lama mempertahankan tiga modul tambahan
  yang sudah dipakai; tenant baru mulai dari fitur inti.
- Ekspor seluruh data tenant dalam satu JSON portabel tanpa kata sandi
  (`/api/ekspor/tenant`), hanya Admin/Kepala Madrasah.
- Penghapusan tenant hanya atas permintaan Admin/Kepala Madrasah dengan
  konfirmasi kata sandi + slug, masa tenggang 30 hari yang dapat
  dibatalkan, dan penghapusan permanen oleh operator hanya sesudah
  tenggang lewat berdasarkan permintaan tersebut.

**Tahap akhir (penyempurnaan) selesai:**

- Akun Saya (`/akun`) untuk semua role: profil dan ganti kata sandi
  (kata sandi lama diverifikasi, baru minimal 8 karakter); admin dapat
  mereset kata sandi pengguna lain dari `/pengguna` (akun sendiri lewat
  Akun Saya)
- Pengalih madrasah di sidebar untuk pengguna dengan lebih dari satu
  keanggotaan aktif; konteks tenant sesi berpindah mengikuti role di
  madrasah tujuan (akun portal tetap diarahkan ke portal)
- Edit dan hapus (soft delete, riwayat terkait tetap tersimpan) untuk
  siswa, guru, rombel, mata pelajaran, buku, aset, dan jenis tagihan,
  dengan konfirmasi hapus dan penjaga: rombel berisi siswa aktif,
  jenis tagihan yang sudah ada tagihannya, serta buku/aset yang sedang
  dipinjam tidak dapat dihapus; edit pengumuman oleh
  pembuat/admin/tata usaha/kepala madrasah
- Audit log (`/audit`, admin & kepala madrasah): 100 aktivitas terakhir
  tenant dengan filter entitas/aksi
- Ekspor CSV ber-BOM UTF-8 (rapi dibuka di Excel, pemisah `;`),
  terfilter tenant dan role: siswa (`/api/ekspor/siswa`), rekap nilai
  semester aktif semua rombel (`/api/ekspor/nilai`), dan tagihan
  (`/api/ekspor/tagihan`), dengan tombol Unduh CSV di halaman terkait

Seluruh tahap (1–7 + penyempurnaan) selesai. Modul yang tersedia:
master data akademik, jadwal, absensi, jurnal, kalender, penilaian,
rapor, PPDB publik, keuangan/SPP dan kas, perpustakaan, inventaris,
persuratan, portal siswa/wali, pengumuman, notifikasi, laporan
eksekutif, pengelolaan pengguna, akun & kata sandi, audit log, dan
ekspor CSV.

**Add-on Tahap 1 — Upload Berkas & Foto + Landing Page Madrasah selesai:**

- Upload berkas (`/berkas`, entitlement `UPLOAD_BERKAS`): kategori berkas
  PPDB, foto siswa, foto guru, arsip surat, logo, hero, dan galeri
  (kategori bukti bayar disiapkan untuk tahap payment gateway).
  Terintegrasi di detail pendaftar PPDB (unggah KK/akta/ijazah/foto
  mencentang checklist otomatis), data siswa/guru (foto per baris),
  persuratan (arsip scan surat), dan landing page (logo/hero/galeri).
- Penyimpanan mode database terbatas tanpa kredensial baru: metadata di
  tabel `Berkas`, isi biner terpisah di `BerkasIsi` (bukan base64 di
  metadata), lewat adapter `src/lib/storage-berkas.ts`. Batas ketat di
  server: maks 2 MiB per berkas, hanya JPEG/PNG/WebP/PDF yang lolos cek
  magic bytes (isi tidak cocok dengan klaim tipe ditolak), kuota
  50 MiB dan 300 berkas aktif per tenant. Filesystem lokal tidak dipakai
  karena hosting serverless tidak persisten. Jalur naik kelas: ganti
  implementasi adapter dengan object storage (S3/R2/Vercel Blob) dan
  migrasikan isi `BerkasIsi`; metadata, kuota, dan aturan akses tetap.
- Akses berkas lewat `/api/berkas/<id>` selalu dicek server: berkas
  privat hanya sesi tenant yang sama dengan entitlement upload aktif
  dan role yang berhak per kategori (berkas PPDB hanya
  Admin/Kepala/Tata Usaha; foto juga Guru; arsip surat
  Admin/Kepala/Tata Usaha). Penolakan menjawab 404. Berkas publik hanya
  logo/hero/galeri yang ditandai publik saat landing tenant terbit.
  Hapus berkas menghapus isi biner permanen (kuota kembali) dan melepas
  rujukan logo/hero/galeri.
- Landing page madrasah (`/landing` untuk Admin/Kepala, entitlement
  `LANDING_PAGE_MADRASAH`): sambutan + nama kepala, profil, visi, misi,
  program, fasilitas, kontak, alamat, tautan peta https, berita publik,
  warna aksen dari pilihan terbatas, serta logo/hero/galeri dari berkas
  publik. Admin mengedit draf dan mengajukan; Kepala Madrasah
  menyetujui/menolak (satu orang dengan dua role berpindah konteks role
  lewat pemilih madrasah). Mengedit isi/aset saat menunggu/terbit
  mengembalikan status ke draf agar melewati persetujuan lagi. Operator
  platform hanya mengatur entitlement dan tidak mengubah isi; operator
  bantuan pun tidak dapat mengedit/mengunggah.
- Publik di `/madrasah/<slug>` hanya bila entitlement aktif dan status
  `TERBIT`, dengan tombol PPDB ke `/ppdb/<slug>`, jenjang aktif dan
  rentang kelas tenant, dan placeholder grafis warna aksen bila belum
  ada foto. Subdomain `<slug>.sim-madrasah.my.id` **belum aktif**;
  helper resolusi host `slugDariHost()` disiapkan untuk tahap domain.
- Tiga tenant demo (MI kelas 1-6, MTs 7-9, MA 10-12) entitlement
  upload + landing aktif dan landing contoh terbit sesuai jenjang tanpa
  foto orang asli; migrasi mengaktifkannya di tenant demo yang sudah
  ada dan generator demo/seed idempoten tanpa menimpa editan admin demo.

**Add-on Tahap 2 — Notifikasi WhatsApp tanpa API + Payment SPP Demo/Manual selesai:**

- Notifikasi WhatsApp (`/notifikasi-whatsapp`, entitlement
  `NOTIFIKASI_WHATSAPP`) **tanpa API Meta dan tanpa gateway tidak resmi**:
  sistem membuat antrean pesan (snapshot isi + nomor ternormalisasi
  Indonesia `628...`), petugas menekan **Kirim via WhatsApp** yang membuka
  tautan resmi `wa.me` dengan teks terisi dari perangkatnya sendiri, lalu
  menandai **terkirim/gagal (catatan wajib) secara manual**. Jenis antrean:
  pengingat tagihan SPP (per tagihan/per kelas), pembayaran diterima
  (otomatis saat pembayaran dicatat bendahara atau pengajuan portal
  disetujui), pengumuman, PPDB diterima (otomatis saat pendaftar diterima
  + manual), dan absensi alpa tanggal tertentu. Filter status/jenis/kelas;
  antrean menunggu yang sama tidak digandakan; penerima tanpa nomor valid
  dilaporkan namanya. Template per jenis dapat diedit Admin Madrasah
  dengan placeholder aman daftar putih (`{nama}`, `{namaSiswa}`,
  `{namaMadrasah}`, `{kelas}`, `{tagihan}`, `{periode}`, `{nominal}`,
  `{sisa}`, `{jatuhTempo}`, `{jumlah}`, `{kwitansi}`, `{judulPengumuman}`,
  `{isiPengumuman}`, `{nomorPendaftaran}`, `{tanggal}`); placeholder asing
  ditolak server. Nomor WhatsApp eksplisit `noWhatsApp` siswa/wali dan
  `noWhatsAppWali` pendaftar (cadangan kolom telepon lama, ter-backfill
  ternormalisasi saat migrasi), dapat diedit di Data Siswa, detail PPDB,
  dan halaman antrean; penerima adalah wali pertama bernomor valid, bila
  tidak ada baru siswa. Adapter pengiriman (`src/lib/whatsapp.ts`) siap
  diganti WhatsApp Business API resmi nanti (template terdaftar Meta,
  kredensial aman, webhook status) tanpa mengubah model antrean; operator
  bantuan hanya melihat antrean.
- Payment SPP **demo/manual** (`/keuangan/pembayaran-demo`, entitlement
  `PAYMENT_GATEWAY_SPP`) **bukan payment gateway**: tidak ada API dan
  tidak ada uang sungguhan yang berpindah lewat aplikasi, label DEMO
  tampil di semua permukaan. Wali/siswa mengajukan dari Portal Saya:
  pilih tagihan, nominal (dibatasi sisa tagihan), metode transfer manual /
  QRIS demo / VA demo (kode simulasi berlabel DEMO tampil setelah
  pengajuan dan di riwayat, tidak dapat dipakai membayar), lampiran bukti
  memakai Berkas kategori `BUKTI_BAYAR` bila entitlement Upload Berkas
  aktif; bila upload nonaktif tetap dapat mengajukan tanpa bukti dengan
  catatan wajib. Bendahara/Admin/Kepala meninjau dari tabel tagihan
  **per kelas/rombel** (filter kelas, status, bulan/periode, pencarian
  siswa; ringkasan per kelas: total tagihan, terbayar, tunggakan,
  pengajuan menunggu). Persetujuan atomik: klaim anti dobel-setujui,
  Pembayaran sah + kwitansi existing + kas + status tagihan + audit +
  notifikasi dalam aplikasi + antrean WhatsApp pembayaran diterima (bila
  add-on WA aktif) dalam satu transaksi; nominal melebihi sisa saat
  ditinjau membatalkan transaksi. Penolakan wajib beralasan, wali melihat
  status/alasan di portal dan dapat mengajukan ulang. Operator bantuan
  tidak dapat menyetujui/menolak; pembayaran manual bendahara yang sudah
  ada tetap berjalan. Bukti bayar hanya dapat dibuka
  Admin/Kepala/Tata Usaha/Bendahara tenant dan pengunggahnya sendiri.
- Tiga tenant demo (MI/MTs/MA) entitlement WhatsApp + Payment demo aktif
  dengan contoh antrean pengingat SPP menunggu dan contoh pengajuan QRIS
  demo Rp50.000 menunggu persetujuan (nomor/kode fiktif berlabel demo);
  migrasi mengaktifkannya di tenant demo yang sudah ada dan generator
  demo/seed idempoten tanpa menggandakan contoh yang sudah ditinjau.

**Add-on Tahap 3 — Domain Khusus (fondasi aman) selesai:**

- Domain Khusus (`/domain-khusus` untuk Admin/Kepala, entitlement
  `DOMAIN_KHUSUS`): Admin/Kepala tenant mengajukan domain milik
  madrasah sendiri (mis. `.sch.id`); operator platform juga dapat
  mencatat domain tenant dari panel **Kelola** di Konsol Operator.
  Domain dinormalisasi server (huruf kecil, punycode untuk nama
  internasional, tanpa skema/port/path), unik di seluruh platform,
  maksimal 3 domain aktif per tenant; domain platform beserta
  subdomainnya dan alamat `*.vercel.app` ditolak. Status:
  `DIAJUKAN` → `MENUNGGU_DNS` → `TERVERIFIKASI` / `DITOLAK` /
  `NONAKTIF`, lengkap dengan catatan peninjauan, siapa mengajukan/
  meninjau, dan riwayat pemeriksaan DNS terakhir.
- Bukti kepemilikan lewat DNS TXT: halaman tenant dan panel operator
  menampilkan instruksi record TXT `_sim-madrasah-verify.<domain>`
  berisi token verifikasi (nilai TXT publik di DNS pemilik domain,
  hanya ditampilkan ke Admin/Kepala tenant pemilik dan operator,
  tidak ditulis ke audit log). Tombol **Periksa DNS** memeriksa
  record itu server-side (`node:dns` `resolveTxt`, batas waktu 5
  detik, kegagalan dijawab pesan aman). Operator memverifikasi hanya
  bila TXT cocok saat diperiksa ulang pada saat verifikasi dan wajib
  mengisi catatan; penolakan/penonaktifan juga wajib beralasan.
  Operator tidak mengubah isi landing; operator bantuan tidak
  mengelola domain.
- **Batas fondasi (jujur): domain terverifikasi belum otomatis
  melayani pengunjung.** Tiga langkah masih manual: (1) operator
  menambahkan domain sebagai custom domain di project Vercel —
  tanpa ini host tidak pernah sampai ke aplikasi; (2) pemilik domain
  memasang target CNAME (subdomain) / A (domain utama) persis seperti
  yang dikonfirmasi operator dari Vercel (jangan memasang CNAME/A
  sebelum target itu diberikan); (3) operator mengaktifkan routing
  host dengan env `DOMAIN_KHUSUS_ROUTING=1`. Routing (`src/proxy.ts`,
  hanya alamat `/` dan `/ppdb`) memetakan host terverifikasi +
  entitlement aktif + landing `TERBIT` ke `/madrasah/<slug>` dan
  `/ppdb/<slug>`; domain utama `sim-madrasah.my.id`, `app.`, `www.`,
  dan `*.vercel.app` tidak pernah diubah, host tak dikenal/tidak
  terverifikasi diteruskan apa adanya tanpa membocorkan tenant.
  Selama langkah manual itu belum lengkap, alamat publik yang
  berlaku tetap `/madrasah/<slug>` (subdomain wildcard
  `<slug>.sim-madrasah.my.id` juga belum aktif).
- Tiga tenant demo (MI/MTs/MA) entitlement Domain Khusus aktif
  dengan status siap diajukan; tidak ada domain contoh palsu —
  demo tidak mengklaim domain milik siapa pun.

**Ringkasan kelima add-on (status jujur):**

| Add-on | Status | Batas yang harus diketahui pembeli |
| --- | --- | --- |
| Upload Berkas & Foto | Live | Penyimpanan database terbatas: maks 2 MiB/berkas, kuota 50 MiB + 300 berkas/tenant; object storage menyusul bila volume tumbuh |
| Landing Page Madrasah | Live | Publik di `/madrasah/<slug>`; subdomain wildcard `<slug>.sim-madrasah.my.id` belum aktif |
| Notifikasi WhatsApp | Live (manual) | Antrean + tautan `wa.me`, petugas mengirim dan menandai terkirim/gagal manual; bukan WhatsApp Business API Meta, bukan pengiriman massal otomatis |
| Payment Gateway SPP | Demo/manual | Pengajuan portal + persetujuan bendahara, QRIS/VA simulasi berlabel DEMO; bukan gateway sungguhan, tidak ada uang berpindah lewat aplikasi |
| Domain Khusus | Fondasi | Pengajuan + verifikasi DNS TXT + peninjauan operator berjalan; domain melayani pengunjung hanya setelah custom domain manual di Vercel + DNS CNAME/A pemilik + routing host diaktifkan operator |

Katalog fitur di Konsol Operator menampilkan kelima add-on ini
(semua `tersedia`) dengan deskripsi berlabel demo/manual/fondasi
seperti tabel di atas, dan operator mengaktifkan/menonaktifkannya
per tenant lewat entitlement.


## Deploy

Produksi berjalan di Vercel + Neon PostgreSQL (region Singapore).
Fungsi Vercel dikunci ke region Singapura (`vercel.json`:
`regions: ["sin1"]`) agar dekat dengan database dan pengguna Indonesia;
halaman admin/portal memakai skeleton loading dan foto landing
dioptimasi (AVIF/WebP) untuk kecepatan.
Environment variables yang wajib diset di hosting (nilai rahasia tidak
pernah masuk repository):

- `DATABASE_URL` — connection string Neon pooled (host `-pooler`)
- `DIRECT_URL` — connection string Neon langsung (untuk migrasi)
- `AUTH_SECRET` — teks acak minimal 32 karakter
- `DOMAIN_KHUSUS_ROUTING` — opsional; isi `1` hanya setelah operator
  menambahkan custom domain tenant secara manual di project Vercel
  (kosong/`0` = routing host domain khusus mati)

Build command di Vercel:

```bash
npx prisma generate && npx prisma migrate deploy && npm run build
```

Push ke branch `main` memicu deploy otomatis termasuk migrasi database.

## Keterbatasan yang diketahui

- Payment SPP masih demo/manual (pengajuan portal + persetujuan
  bendahara, QRIS/VA simulasi berlabel DEMO). Payment gateway sungguhan
  (API key, webhook, rekonsiliasi otomatis) belum ada; pembayaran tetap
  dilakukan di luar aplikasi.
- Notifikasi WhatsApp masih manual lewat tautan wa.me per pesan (tanpa
  API Meta, tanpa gateway tidak resmi); pengiriman massal otomatis
  menunggu WhatsApp Business API resmi. Email gateway belum ada.
- Penyimpanan berkas masih mode database terbatas (2 MiB/berkas,
  50 MiB/tenant); object storage khusus menyusul bila volume tumbuh.
- Domain khusus masih fondasi: pengajuan + verifikasi DNS TXT +
  peninjauan operator berjalan, tetapi domain tenant baru melayani
  pengunjung setelah operator menambahkan custom domain manual di
  Vercel, pemilik domain memasang CNAME/A sesuai target Vercel, dan
  routing host diaktifkan (`DOMAIN_KHUSUS_ROUTING=1`). Subdomain
  wildcard `<slug>.sim-madrasah.my.id` belum aktif; landing publik
  memakai `/madrasah/<slug>`.
- Belum ada integrasi EMIS Kemenag (umumnya lewat ekspor/impor berkas;
  ekspor CSV siswa/nilai/tagihan sudah tersedia sebagai modal awal).
- Belum ada lupa kata sandi mandiri lewat email; reset dilakukan admin
  madrasah dari menu Pengguna.

## Menjalankan secara lokal

Prasyarat: Node.js 20+ dan PostgreSQL yang berjalan (lokal atau layanan
seperti Neon/Supabase). Untuk Neon, isi `DATABASE_URL` dengan string
pooled (host berakhiran `-pooler`, untuk aplikasi) dan `DIRECT_URL`
dengan string langsung tanpa `-pooler` (untuk migrasi Prisma).

```bash
npm install
cp .env.example .env   # sesuaikan DATABASE_URL dan AUTH_SECRET
npm run db:migrate     # buat tabel dari prisma/schema.prisma
npm run db:seed        # operator platform + tenant demo MI/MTs/MA/SMP (password dari env SEED_*)
npm run dev            # http://localhost:3000
```

Perintah lain: `npm run lint`, `npm run build`, `npm run db:studio`.

Akun hasil seed (password wajib diset sendiri lewat env
`SEED_OPERATOR_PASSWORD` / `SEED_ADMIN_PASSWORD`, tidak ada password bawaan;
nama env lama `SEED_SUPERADMIN_*` masih diterima):

- Operator platform: `admin@sim-madrasah.my.id` (bukan anggota tenant
  mana pun; masuk tenant hanya dengan izin bantuan madrasah)
- Admin tenant demo per jenjang: MI `demo@sim-madrasah.my.id`
  (kelas 1-6), MTs `demo-mts@sim-madrasah.my.id` (kelas 7-9), MA
  `demo-ma@sim-madrasah.my.id` (kelas 10-12)
- Tenant demo sekolah umum SMP `sekolah-demo-smp` (kelas 7-9), login role
  inti saja: Admin `demo-sekolah@simsekolahku.my.id`, Kepala
  `kepala.demo@simsekolahku.my.id`, Guru `guru.demo@simsekolahku.my.id`,
  Siswa `siswa.demo@simsekolahku.my.id`, Wali
  `wali.demo@simsekolahku.my.id`. Role TU/Bendahara/Pustakawan tetap ada
  di sistem sebagai opsi, tanpa akun demo.
- Portal siswa/wali demo per tenant: `siswa.demo@`/`wali.demo@` (MI),
  `siswa.demo.mts@`/`wali.demo.mts@` (MTs), `siswa.demo.ma@`/
  `wali.demo.ma@sim-madrasah.my.id` (MA); password seed sama dengan
  `SEED_ADMIN_PASSWORD`

Tanpa akses database, operator pertama dan tenant demo juga dapat
dibuat dari halaman `/setup-awal` dalam satu form: Admin/Kepala tenant
yang sudah login (selagi belum ada operator) menetapkan kata sandi
operator `admin@sim-madrasah.my.id` dan admin demo MI/MTs/MA/SMP dan kata sandi bersama role inti demo SMP sendiri
atau memakai tombol Buat Sandi Kuat di form (sandi hasil generate hanya
tampil di form untuk disimpan pemilik akun, tidak dikirim ke mana pun).
Sesudah operator ada, hanya operator yang dapat membuat/melengkapi
tenant demo dari halaman yang sama; form sandi hanya tampil untuk admin
demo yang belum ada dan sandi yang sudah ada tidak ditimpa. Setelah
setup awal berhasil, akun lama `hasan@aliyah.com` dinonaktifkan otomatis.
Kata sandi dapat diganti lewat menu Akun Saya; admin demo mereset kata
sandi portal demo lewat menu Pengguna tenant demonya.

## Catatan keamanan

Repository ini publik. Jangan pernah meng-commit data asli siswa/guru, kredensial, atau berkas `.env`. Gunakan `.env.example` untuk contoh konfigurasi tanpa nilai rahasia.


## CBT & LMS (add-on per tenant)

Entitlement terpisah `CBT_UJIAN_ONLINE` dan `LMS_KELAS_ONLINE` diatur
Operator Platform per tenant; tenant demo MI/MTs/MA/SMP aktif sebagai contoh.

- CBT `/cbt`: bank soal per mapel (pilihan ganda + esai, kategori, tingkat
  kesulitan), ujian terjadwal per rombel dengan durasi/token opsional/acak
  soal dan opsi, pengerjaan siswa dengan jawaban tersimpan di server,
  nilai pilihan ganda otomatis, esai dinilai guru, rekap per rombel.
- LMS `/lms`: kelas online per mapel/rombel, materi teks/tautan/berkas,
  tugas bertenggat dengan pengumpulan teks/tautan/berkas, penilaian dan
  feedback guru, pengumuman kelas. Siswa mengerjakan, wali melihat hasil.
- Role inti demo sekolah: Admin Sekolah (termasuk TU/Bendahara/Pustakawan),
  Kepala Sekolah, Guru (termasuk wali kelas/BK dasar), Siswa, Wali.
  Operator Platform terpisah di luar tenant.

## Perbaikan audit login UI per role

Berlaku untuk sekolah dan madrasah:

- Impor data Admin di `/impor-data`: template CSV siswa, guru, rombel,
  dan mata pelajaran; unggah CSV/XLSX, pratinjau validasi per baris,
  lalu impor baris valid secara idempoten per tenant dengan audit log.
- Menu dirampingkan per role. Setup Awal & Demo hanya Operator Platform.
- Guru dibatasi rombel/mata pelajaran yang diampu dan rombel wali kelas;
  halaman `/kelas-saya` merangkum jadwal serta pekerjaan hari ini.
- Kepala mendapat dashboard keputusan: pembayaran dan PPDB menunggu,
  alpa berulang, tunggakan, kelas belum absensi/nilai, dan landing
  menunggu persetujuan.
- CBT siswa satu soal per layar dengan navigasi nomor, penjelasan token,
  timer, autosave otomatis, indikator tersimpan, dan konfirmasi soal kosong.
- Checklist onboarding serta SOP reset/backup ada di dashboard Admin,
  Konsol Operator, Privasi & Data, dan `docs/onboarding-dan-sop.md`.
  Backup otomatis terjadwal belum diklaim; ekspor tenant berkala manual.
