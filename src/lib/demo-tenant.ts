import type { PrismaClient } from "@prisma/client";

/**
 * Tenant demo bersih per jenjang untuk bahan demo penjualan, terpisah
 * dari tenant contoh pengujian. Seluruh data di sini fiktif dan aman
 * ditampilkan: MI (slug lama madrasah-demo), MTs, dan MA masing-masing
 * tenant sendiri dengan jenjang aktif tunggal sesuai jenjangnya.
 *
 * Fungsi ini idempoten: aman dijalankan berulang dari seed maupun dari
 * halaman /setup-awal untuk melengkapi data demo yang belum ada, tanpa
 * menggandakan baris dan tanpa menimpa kata sandi admin yang sudah ada.
 * Tenant pelanggan lain tidak pernah disentuh.
 */

export const DEMO_SLUG = "madrasah-demo";
export const DEMO_NAMA = "Madrasah Demo MI";
export const EMAIL_OPERATOR_AWAL = "admin@sim-madrasah.my.id";
export const EMAIL_ADMIN_DEMO = "demo@sim-madrasah.my.id";
export const EMAIL_SISWA_DEMO = "siswa.demo@sim-madrasah.my.id";
export const EMAIL_WALI_DEMO = "wali.demo@sim-madrasah.my.id";

export type KodeJenjangDemo = "MI" | "MTs" | "MA" | "SMP";

export interface KonfigurasiTenantDemo {
  kodeJenjang: KodeJenjangDemo;
  slug: string;
  nama: string;
  namaAdmin: string;
  emailAdmin: string;
  emailSiswa: string;
  emailWali: string;
  /** Akun role tambahan selain admin/siswa/wali (demo sekolah umum). */
  akunRole?: { role: "KEPALA_MADRASAH" | "GURU" | "TATA_USAHA" | "BENDAHARA" | "PUSTAKAWAN"; email: string; nama: string; label: string }[];
  /** Akhiran field form setup: "" (MI, kompatibel lama), "Mts", "Ma". */
  akhiranField: string;
  /** Tingkat pertama; MI 1-6, MTs 7-9, MA 10-12. */
  tingkatAwal: number;
  jumlahTingkat: number;
  kapasitasRombel: number;
  mapel: { kode: string; nama: string; kelompok: string }[];
  materiJurnal: string;
  catatanJurnal: string;
  asalSekolahPPDB: string;
  nominalSPP: number;
  /** Awalan NIS/NIP/nomor kwitansi; MI mempertahankan format lama. */
  awalanId: string;
  buku: { isbn: string; judul: string; penulis: string; kategori: string }[];
  /** Isi landing page publik contoh (fiktif, tanpa foto orang asli). */
  landing: {
    warnaAksen: string;
    sambutanKepala: string;
    namaKepala: string;
    profil: string;
    visi: string;
    misi: string;
    program: string;
    fasilitas: string;
    kontak: string;
    alamat: string;
    beritaJudul: string;
    beritaIsi: string;
  };
}

export const TENANT_DEMO: KonfigurasiTenantDemo[] = [
  {
    kodeJenjang: "MI",
    slug: DEMO_SLUG,
    nama: DEMO_NAMA,
    namaAdmin: "Admin Madrasah Demo MI",
    emailAdmin: EMAIL_ADMIN_DEMO,
    emailSiswa: EMAIL_SISWA_DEMO,
    emailWali: EMAIL_WALI_DEMO,
    akhiranField: "",
    tingkatAwal: 1,
    jumlahTingkat: 6,
    kapasitasRombel: 28,
    mapel: [
      { kode: "MTK", nama: "Matematika", kelompok: "Umum" },
      { kode: "FIQ", nama: "Fikih", kelompok: "Keagamaan" },
    ],
    materiJurnal: "Penjumlahan bilangan sampai 20 (contoh)",
    catatanJurnal: "Siswa berlatih dengan benda konkret.",
    asalSekolahPPDB: "RA Contoh",
    nominalSPP: 150000,
    awalanId: "DEMO",
    buku: [
      { isbn: "9786020000001", judul: "Matematika untuk Madrasah Ibtidaiyah", penulis: "Tim Penulis", kategori: "Pelajaran" },
      { isbn: "9786020000002", judul: "Fikih Ibadah", penulis: "Ustadz Demo", kategori: "Keagamaan" },
    ],
    landing: {
      warnaAksen: "EMERALD",
      sambutanKepala:
        "Assalamu'alaikum warahmatullahi wabarakatuh. Selamat datang di Madrasah Demo MI. Kami mendampingi anak kelas 1-6 tumbuh ceria, berakhlak, dan gemar belajar Al-Qur'an sejak dini. Ini adalah madrasah contoh untuk demo SIM Madrasah.",
      namaKepala: "Kepala Madrasah Demo MI",
      profil:
        "Madrasah Demo MI adalah madrasah ibtidaiyah contoh dengan kelas 1 sampai 6. Pembelajaran memadukan kurikulum umum dan keagamaan dengan pembiasaan ibadah, tahfiz juz 30, dan kegiatan bermain sambil belajar yang aman untuk anak.",
      visi: "Terwujudnya peserta didik kelas 1-6 yang berakhlak mulia, cerdas, mandiri, dan cinta Al-Qur'an.",
      misi: "Membiasakan salat, doa harian, dan adab sejak kelas 1\nMenguatkan baca-tulis-hitung dan literasi anak\nMenghafal juz 30 dengan metode menyenangkan\nMembangun kemitraan erat dengan orang tua",
      program: "Tahfiz Juz 30\nPembiasaan Ibadah & Adab\nLiterasi dan Numerasi Dasar\nEkstrakurikuler Pramuka & Seni Islami",
      fasilitas: "Ruang kelas 1-6\nPerpustakaan anak\nMusholla\nLapangan bermain\nRuang UKS",
      kontak: "Telepon/WhatsApp: 0812-0000-0000\nEmail: demo@sim-madrasah.my.id",
      alamat: "Jl. Pendidikan Contoh No. 1 (alamat demo)",
      beritaJudul: "PPDB Madrasah Demo MI Dibuka",
      beritaIsi:
        "Pendaftaran peserta didik baru kelas 1 Madrasah Demo MI dibuka. Silakan daftar melalui tombol Daftar PPDB di halaman ini, lalu siapkan KK, akta kelahiran, dan pas foto anak untuk verifikasi.",
    },
  },
  {
    kodeJenjang: "MTs",
    slug: "madrasah-demo-mts",
    nama: "Madrasah Demo MTs",
    namaAdmin: "Admin Madrasah Demo MTs",
    emailAdmin: "demo-mts@sim-madrasah.my.id",
    emailSiswa: "siswa.demo.mts@sim-madrasah.my.id",
    emailWali: "wali.demo.mts@sim-madrasah.my.id",
    akhiranField: "Mts",
    tingkatAwal: 7,
    jumlahTingkat: 3,
    kapasitasRombel: 32,
    mapel: [
      { kode: "MTK", nama: "Matematika", kelompok: "Umum" },
      { kode: "BING", nama: "Bahasa Inggris", kelompok: "Umum" },
    ],
    materiJurnal: "Bilangan bulat dan operasinya (contoh)",
    catatanJurnal: "Siswa berlatih soal cerita bilangan bulat.",
    asalSekolahPPDB: "MI Contoh",
    nominalSPP: 200000,
    awalanId: "DEMO-MTS",
    buku: [
      { isbn: "9786020000011", judul: "Matematika untuk Madrasah Tsanawiyah", penulis: "Tim Penulis", kategori: "Pelajaran" },
      { isbn: "9786020000012", judul: "Bahasa Inggris untuk MTs", penulis: "Tim Penulis", kategori: "Pelajaran" },
    ],
    landing: {
      warnaAksen: "TEAL",
      sambutanKepala:
        "Assalamu'alaikum warahmatullahi wabarakatuh. Madrasah Demo MTs menyambut peserta didik kelas 7-9 untuk bertumbuh dalam ilmu, akhlak, dan kemandirian remaja. Ini adalah madrasah contoh untuk demo SIM Madrasah.",
      namaKepala: "Kepala Madrasah Demo MTs",
      profil:
        "Madrasah Demo MTs adalah madrasah tsanawiyah contoh dengan kelas 7 sampai 9. Siswa dibina dalam penguasaan sains dan bahasa, tahfiz, serta karakter remaja yang bertanggung jawab menghadapi jenjang berikutnya.",
      visi: "Terwujudnya peserta didik kelas 7-9 yang berilmu, berakhlak, terampil berbahasa, dan siap melanjutkan ke jenjang aliyah.",
      misi: "Menguatkan matematika, sains, dan bahasa Inggris\nMelanjutkan hafalan Al-Qur'an secara bertahap\nMembina organisasi siswa dan kepemimpinan\nMendampingi remaja dengan bimbingan konseling",
      program: "Tahfiz & Tahsin\nKelas Bahasa Inggris\nOlimpiade Sains & Matematika\nOSIM dan Pramuka",
      fasilitas: "Ruang kelas 7-9\nLaboratorium komputer\nPerpustakaan\nMasjid madrasah\nLapangan olahraga",
      kontak: "Telepon/WhatsApp: 0812-0000-0000\nEmail: demo-mts@sim-madrasah.my.id",
      alamat: "Jl. Pendidikan Contoh No. 2 (alamat demo)",
      beritaJudul: "PPDB Madrasah Demo MTs Dibuka",
      beritaIsi:
        "Pendaftaran peserta didik baru kelas 7 Madrasah Demo MTs dibuka bagi lulusan MI/SD. Daftar melalui tombol Daftar PPDB, lalu siapkan KK, akta, ijazah/SKL, dan pas foto untuk verifikasi.",
    },
  },
  {
    kodeJenjang: "MA",
    slug: "madrasah-demo-ma",
    nama: "Madrasah Demo MA",
    namaAdmin: "Admin Madrasah Demo MA",
    emailAdmin: "demo-ma@sim-madrasah.my.id",
    emailSiswa: "siswa.demo.ma@sim-madrasah.my.id",
    emailWali: "wali.demo.ma@sim-madrasah.my.id",
    akhiranField: "Ma",
    tingkatAwal: 10,
    jumlahTingkat: 3,
    kapasitasRombel: 36,
    mapel: [
      { kode: "MTK", nama: "Matematika", kelompok: "Umum" },
      { kode: "FIQ", nama: "Fikih", kelompok: "Keagamaan" },
    ],
    materiJurnal: "Persamaan dan pertidaksamaan linear (contoh)",
    catatanJurnal: "Siswa berdiskusi menyelesaikan soal aplikasi.",
    asalSekolahPPDB: "MTs Contoh",
    nominalSPP: 250000,
    awalanId: "DEMO-MA",
    buku: [
      { isbn: "9786020000021", judul: "Matematika untuk Madrasah Aliyah", penulis: "Tim Penulis", kategori: "Pelajaran" },
      { isbn: "9786020000022", judul: "Fikih untuk Madrasah Aliyah", penulis: "Ustadz Demo", kategori: "Keagamaan" },
    ],
    landing: {
      warnaAksen: "NAVY",
      sambutanKepala:
        "Assalamu'alaikum warahmatullahi wabarakatuh. Madrasah Demo MA menyiapkan siswa kelas 10-12 menuju perguruan tinggi dan dunia kerja dengan fondasi keislaman yang kokoh. Ini adalah madrasah contoh untuk demo SIM Madrasah.",
      namaKepala: "Kepala Madrasah Demo MA",
      profil:
        "Madrasah Demo MA adalah madrasah aliyah contoh dengan kelas 10 sampai 12. Pembelajaran menekankan pendalaman fikih dan ilmu agama, persiapan UTBK dan beasiswa, serta riset dan karya tulis siswa.",
      visi: "Terwujudnya lulusan kelas 10-12 yang alim, cendekia, berkarakter, dan siap bersaing di perguruan tinggi.",
      misi: "Mendalami fikih, tafsir, dan bahasa Arab\nMenyiapkan siswa menghadapi seleksi perguruan tinggi\nMengembangkan riset dan literasi akademik\nMembina kepemimpinan dan pengabdian masyarakat",
      program: "Pendalaman Fikih & Kitab\nPersiapan UTBK dan Beasiswa\nRiset & Karya Tulis Ilmiah\nTahfiz Lanjutan",
      fasilitas: "Ruang kelas 10-12\nLaboratorium sains & komputer\nPerpustakaan\nMasjid madrasah\nAula serbaguna",
      kontak: "Telepon/WhatsApp: 0812-0000-0000\nEmail: demo-ma@sim-madrasah.my.id",
      alamat: "Jl. Pendidikan Contoh No. 3 (alamat demo)",
      beritaJudul: "PPDB Madrasah Demo MA Dibuka",
      beritaIsi:
        "Pendaftaran peserta didik baru kelas 10 Madrasah Demo MA dibuka bagi lulusan MTs/SMP. Daftar melalui tombol Daftar PPDB, lalu siapkan KK, akta, ijazah/SKL, dan pas foto untuk verifikasi.",
    },
  },
  {
    kodeJenjang: "SMP",
    slug: "sekolah-demo-smp",
    nama: "Sekolah Demo SMP",
    namaAdmin: "Admin Sekolah Demo SMP",
    emailAdmin: "demo-sekolah@simsekolahku.my.id",
    emailSiswa: "siswa.demo@simsekolahku.my.id",
    emailWali: "wali.demo@simsekolahku.my.id",
    akunRole: [
      { role: "KEPALA_MADRASAH", email: "kepala.demo@simsekolahku.my.id", nama: "Kepala Sekolah Demo SMP", label: "Kepala Sekolah" },
      { role: "GURU", email: "guru.demo@simsekolahku.my.id", nama: "Guru Demo Satu", label: "Guru" },
    ],
    akhiranField: "Smp",
    tingkatAwal: 7,
    jumlahTingkat: 3,
    kapasitasRombel: 32,
    mapel: [
      { kode: "MTK", nama: "Matematika", kelompok: "Umum" },
      { kode: "BING", nama: "Bahasa Inggris", kelompok: "Umum" },
    ],
    materiJurnal: "Bilangan bulat dan operasinya (contoh)",
    catatanJurnal: "Siswa berlatih soal cerita bilangan bulat.",
    asalSekolahPPDB: "SD Contoh",
    nominalSPP: 200000,
    awalanId: "DEMO-SMP",
    buku: [
      { isbn: "9786020000031", judul: "Matematika untuk SMP", penulis: "Tim Penulis", kategori: "Pelajaran" },
      { isbn: "9786020000032", judul: "Bahasa Inggris untuk SMP", penulis: "Tim Penulis", kategori: "Pelajaran" },
    ],
    landing: {
      warnaAksen: "BIRU",
      sambutanKepala:
        "Selamat datang di Sekolah Demo SMP. Kami mendampingi peserta didik kelas 7-9 bertumbuh cerdas, berkarakter, dan siap menghadapi jenjang berikutnya. Ini adalah sekolah contoh untuk demo SIM Sekolah.",
      namaKepala: "Kepala Sekolah Demo SMP",
      profil:
        "Sekolah Demo SMP adalah sekolah menengah pertama contoh dengan kelas 7 sampai 9. Pembelajaran menekankan literasi, numerasi, sains, bahasa Inggris, dan pembinaan karakter remaja.",
      visi: "Terwujudnya peserta didik kelas 7-9 yang cerdas, berkarakter, terampil, dan siap melanjutkan pendidikan.",
      misi: "Menguatkan literasi dan numerasi\nMengembangkan sains dan bahasa Inggris\nMembina kepemimpinan dan kemandirian siswa\nMembangun kemitraan dengan orang tua",
      program: "Kelas Bahasa Inggris\nOlimpiade Sains & Matematika\nLiterasi Digital\nOSIS dan Pramuka",
      fasilitas: "Ruang kelas 7-9\nLaboratorium komputer\nPerpustakaan\nLapangan olahraga\nRuang UKS",
      kontak: "Telepon/WhatsApp: 0812-0000-0000\nEmail: demo-sekolah@simsekolahku.my.id",
      alamat: "Jl. Pendidikan Contoh No. 4 (alamat demo)",
      beritaJudul: "PPDB Sekolah Demo SMP Dibuka",
      beritaIsi:
        "Pendaftaran peserta didik baru kelas 7 Sekolah Demo SMP dibuka bagi lulusan SD/MI. Daftar melalui tombol Daftar PPDB, lalu siapkan KK, akta, ijazah/SKL, dan pas foto untuk verifikasi.",
    },
  },
];

export interface OpsiTenantDemo {
  /** Pengguna yang menjadi Admin Madrasah tenant demo. */
  adminUserId: string;
  /**
   * Hash kata sandi awal akun portal siswa/wali demo. Pada jalur setup
   * awal ini hash dari kata sandi acak yang tidak diketahui siapa pun;
   * admin demo meresetnya sendiri lewat menu Pengguna sebelum demo.
   * Pada jalur seed ini hash dari SEED_ADMIN_PASSWORD.
   */
  hashKataSandiPortal: string;
  /** Hash kata sandi bersama akun role demo sekolah; dibuat hanya bila belum ada. */
  hashKataSandiRole?: string;
  /** Seed: samakan kata sandi role/portal dengan env. */
  perbaruiKataSandiRole?: boolean;
  emailSiswa?: string;
  emailWali?: string;
  /** Seed: samakan kata sandi portal dengan env setiap seed dijalankan. */
  perbaruiKataSandiPortal?: boolean;
}

const JENJANG_STANDAR = [
  { kode: "RA", nama: "Raudhatul Athfal", urutan: 1 },
  { kode: "SD", nama: "Sekolah Dasar", urutan: 2 },
  { kode: "MI", nama: "Madrasah Ibtidaiyah", urutan: 3 },
  { kode: "SMP", nama: "Sekolah Menengah Pertama", urutan: 4 },
  { kode: "MTs", nama: "Madrasah Tsanawiyah", urutan: 5 },
  { kode: "SMA", nama: "Sekolah Menengah Atas", urutan: 6 },
  { kode: "SMK", nama: "Sekolah Menengah Kejuruan", urutan: 7 },
  { kode: "MA", nama: "Madrasah Aliyah", urutan: 8 },
  { kode: "MAK", nama: "Madrasah Aliyah Kejuruan", urutan: 9 },
];

export async function siapkanTenantDemo(
  db: PrismaClient,
  opsi: OpsiTenantDemo,
  konfigurasi: KonfigurasiTenantDemo = TENANT_DEMO[0],
) {
  const existing = await db.madrasah.findUnique({
    where: { slug: konfigurasi.slug },
  });
  if (existing?.hapusDimintaAt) {
    throw new Error(
      `Tenant demo ${konfigurasi.kodeJenjang} sedang dalam masa tenggang penghapusan. Batalkan permintaan penghapusannya dulu dari tenant demo itu.`,
    );
  }

  const madrasah = await db.madrasah.upsert({
    where: { slug: konfigurasi.slug },
    update: { nama: konfigurasi.nama, statusLangganan: "AKTIF", isAktif: true, jenjangDiminta: [konfigurasi.kodeJenjang], jenjangDikonfirmasi: true },
    create: { nama: konfigurasi.nama, slug: konfigurasi.slug, statusLangganan: "AKTIF", jenjangDiminta: [konfigurasi.kodeJenjang], jenjangDikonfirmasi: true },
  });

  // Tenant demo: modul tambahan aktif agar dapat didemokan, termasuk
  // add-on Upload Berkas & Foto, Landing Page Madrasah, Notifikasi
  // WhatsApp tanpa API, Payment SPP demo/manual, dan Domain Khusus
  // (fondasi pengajuan; tanpa baris domain contoh palsu).
  for (const kode of [
    "PERPUSTAKAAN",
    "INVENTARIS",
    "PERSURATAN",
    "UPLOAD_BERKAS",
    "LANDING_PAGE_MADRASAH",
    "NOTIFIKASI_WHATSAPP",
    "PAYMENT_GATEWAY_SPP",
    "DOMAIN_KHUSUS",
    "CBT_UJIAN_ONLINE",
    "LMS_KELAS_ONLINE",
  ]) {
    await db.madrasahFitur.upsert({
      where: { madrasahId_kode: { madrasahId: madrasah.id, kode } },
      update: { isAktif: true, dinonaktifkanAt: null },
      create: { madrasahId: madrasah.id, kode, isAktif: true },
    });
  }

  // Landing page contoh terbit sesuai jenjang, tanpa foto orang asli
  // (placeholder grafis warna aksen). Create-only: menjalankan ulang
  // generator tidak menimpa isi yang sudah diedit admin demo.
  await db.landingMadrasah.upsert({
    where: { madrasahId: madrasah.id },
    update: {},
    create: {
      madrasahId: madrasah.id,
      status: "TERBIT",
      template: "PREMIUM",
      diterbitkanAt: new Date(),
      ...konfigurasi.landing,
    },
  });

  await db.membership.upsert({
    where: {
      userId_madrasahId_role: {
        userId: opsi.adminUserId,
        madrasahId: madrasah.id,
        role: "ADMIN_MADRASAH",
      },
    },
    update: { isAktif: true },
    create: {
      userId: opsi.adminUserId,
      madrasahId: madrasah.id,
      role: "ADMIN_MADRASAH",
    },
  });

  const tahunAjaran = await db.tahunAjaran.upsert({
    where: { madrasahId_nama: { madrasahId: madrasah.id, nama: "2026/2027" } },
    update: { isAktif: true },
    create: { madrasahId: madrasah.id, nama: "2026/2027", isAktif: true },
  });

  const semester = await db.semester.upsert({
    where: {
      tahunAjaranId_tipe: { tahunAjaranId: tahunAjaran.id, tipe: "GANJIL" },
    },
    update: { isAktif: true },
    create: {
      madrasahId: madrasah.id,
      tahunAjaranId: tahunAjaran.id,
      tipe: "GANJIL",
      isAktif: true,
    },
  });

  let jenjangAktif = null;
  for (const j of JENJANG_STANDAR) {
    const hasil = await db.jenjang.upsert({
      where: { madrasahId_kode: { madrasahId: madrasah.id, kode: j.kode } },
      update: { nama: j.nama, urutan: j.urutan, isAktif: j.kode === konfigurasi.kodeJenjang },
      create: { madrasahId: madrasah.id, ...j, isAktif: j.kode === konfigurasi.kodeJenjang },
    });
    if (j.kode === konfigurasi.kodeJenjang) jenjangAktif = hasil;
  }
  if (!jenjangAktif) {
    throw new Error(`Jenjang ${konfigurasi.kodeJenjang} tenant demo gagal disiapkan.`);
  }

  // Kelas penuh per jenjang: MI 1-6, MTs 7-9, MA 10-12, satu rombel A
  // tiap tingkat. Tenant MI lama dilengkapi kelas 2-6 tanpa menyentuh 1A.
  const rombelList = [];
  for (let i = 0; i < konfigurasi.jumlahTingkat; i++) {
    const nomorKelas = konfigurasi.tingkatAwal + i;
    const tingkat = await db.tingkat.upsert({
      where: { jenjangId_nama: { jenjangId: jenjangAktif.id, nama: `Kelas ${nomorKelas}` } },
      update: {},
      create: {
        madrasahId: madrasah.id,
        jenjangId: jenjangAktif.id,
        nama: `Kelas ${nomorKelas}`,
        urutan: nomorKelas,
      },
    });
    const rombelKelas = await db.rombel.upsert({
      where: {
        madrasahId_tahunAjaranId_tingkatId_nama: {
          madrasahId: madrasah.id,
          tahunAjaranId: tahunAjaran.id,
          tingkatId: tingkat.id,
          nama: `${nomorKelas}A`,
        },
      },
      update: {},
      create: {
        madrasahId: madrasah.id,
        tingkatId: tingkat.id,
        tahunAjaranId: tahunAjaran.id,
        nama: `${nomorKelas}A`,
        kapasitas: konfigurasi.kapasitasRombel,
      },
    });
    rombelList.push(rombelKelas);
  }
  const rombel = rombelList[0];

  const mapelContoh = konfigurasi.mapel;
  const mapelByKode = new Map<string, { id: string }>();
  for (const m of mapelContoh) {
    const mapel = await db.mataPelajaran.upsert({
      where: { madrasahId_kode: { madrasahId: madrasah.id, kode: m.kode } },
      update: {},
      create: { madrasahId: madrasah.id, ...m },
    });
    mapelByKode.set(m.kode, mapel);
    await db.kkmMapel.upsert({
      where: {
        madrasahId_mataPelajaranId: {
          madrasahId: madrasah.id,
          mataPelajaranId: mapel.id,
        },
      },
      update: { kkm: 75 },
      create: { madrasahId: madrasah.id, mataPelajaranId: mapel.id, kkm: 75 },
    });
  }
  const mapelUtama = mapelByKode.get(konfigurasi.mapel[0].kode)!;
  const mapelKedua = mapelByKode.get(konfigurasi.mapel[1].kode)!;

  const guruContoh = [
    { nip: `${konfigurasi.awalanId}-001`, nama: "Guru Demo Satu" },
    { nip: `${konfigurasi.awalanId}-002`, nama: "Guru Demo Dua" },
  ];
  const guruList = [];
  for (const g of guruContoh) {
    let guru = await db.guru.findFirst({
      where: { madrasahId: madrasah.id, nip: g.nip },
    });
    guru ??= await db.guru.create({
      data: { madrasahId: madrasah.id, ...g },
    });
    guruList.push(guru);
  }
  const [guruUtama, guruKedua] = guruList;

  // Siswa demo disebar ke semua rombel agar tiap kelas terasa hidup.
  // Tiga siswa pertama tetap di rombel awal (1A/7A/10A) untuk absensi,
  // nilai, dan SPP contoh; tenant MI lama tidak memindahkan siswa 1A-nya.
  const namaSiswaDemo = [
    "Satu", "Dua", "Tiga", "Empat", "Lima", "Enam", "Tujuh",
    "Delapan", "Sembilan", "Sepuluh", "Sebelas", "Dua Belas", "Tiga Belas",
  ];
  const jumlahSiswaDemo = 3 + (rombelList.length - 1) * 2;
  const siswaList = [];
  for (let i = 0; i < jumlahSiswaDemo; i++) {
    const nis = `${konfigurasi.awalanId}-${String(i + 1).padStart(3, "0")}`;
    let siswa = await db.siswa.findFirst({
      where: { madrasahId: madrasah.id, nis },
    });
    siswa ??= await db.siswa.create({
      data: {
        madrasahId: madrasah.id,
        nis,
        nama: `Siswa Demo ${namaSiswaDemo[i]}`,
        status: "AKTIF",
      },
    });
    siswaList.push(siswa);
    const rombelSiswa =
      i < 3 ? rombelList[0] : rombelList[1 + Math.floor((i - 3) / 2)];
    await db.penempatanSiswa.upsert({
      where: {
        siswaId_tahunAjaranId: {
          siswaId: siswa.id,
          tahunAjaranId: tahunAjaran.id,
        },
      },
      update: { rombelId: rombelSiswa.id },
      create: {
        madrasahId: madrasah.id,
        siswaId: siswa.id,
        rombelId: rombelSiswa.id,
        tahunAjaranId: tahunAjaran.id,
      },
    });
  }
  const siswaDemo = siswaList[0];

  for (const rombelKelas of rombelList) {
    for (const [guru, mapel] of [
      [guruUtama, mapelUtama],
      [guruKedua, mapelKedua],
    ] as const) {
      await db.pengampuMapel.upsert({
        where: {
          guruId_mataPelajaranId_rombelId_tahunAjaranId: {
            guruId: guru.id,
            mataPelajaranId: mapel.id,
            rombelId: rombelKelas.id,
            tahunAjaranId: tahunAjaran.id,
          },
        },
        update: {},
        create: {
          madrasahId: madrasah.id,
          guruId: guru.id,
          mataPelajaranId: mapel.id,
          rombelId: rombelKelas.id,
          tahunAjaranId: tahunAjaran.id,
        },
      });
    }
  }

  // Jadwal Senin tiap rombel; jam bergeser per rombel agar guru yang sama
  // tidak mengajar dua kelas pada jam yang sama. Rombel awal mempertahankan
  // jam lama 07.00-08.30.
  for (const [indeks, rombelKelas] of rombelList.entries()) {
    const ruang = await db.ruang.upsert({
      where: { madrasahId_nama: { madrasahId: madrasah.id, nama: `Ruang ${rombelKelas.nama}` } },
      update: {},
      create: { madrasahId: madrasah.id, nama: `Ruang ${rombelKelas.nama}`, kapasitas: konfigurasi.kapasitasRombel },
    });
    const jadwalContoh = [
      { guru: guruUtama, mapel: mapelUtama, hari: "SENIN" as const, mulai: 420 + indeks * 90, selesai: 465 + indeks * 90 },
      { guru: guruKedua, mapel: mapelKedua, hari: "SENIN" as const, mulai: 465 + indeks * 90, selesai: 510 + indeks * 90 },
    ];
    for (const j of jadwalContoh) {
      const ada = await db.jadwalPelajaran.findFirst({
        where: {
          madrasahId: madrasah.id,
          tahunAjaranId: tahunAjaran.id,
          semesterId: semester.id,
          rombelId: rombelKelas.id,
          mataPelajaranId: j.mapel.id,
          guruId: j.guru.id,
          hari: j.hari,
          jamMulaiMenit: j.mulai,
        },
      });
      if (!ada) {
        await db.jadwalPelajaran.create({
          data: {
            madrasahId: madrasah.id,
            tahunAjaranId: tahunAjaran.id,
            semesterId: semester.id,
            rombelId: rombelKelas.id,
            mataPelajaranId: j.mapel.id,
            guruId: j.guru.id,
            ruangId: ruang.id,
            hari: j.hari,
            jamMulaiMenit: j.mulai,
            jamSelesaiMenit: j.selesai,
          },
        });
      }
    }
  }

  // Absensi contoh tiga hari agar rekap kehadiran langsung terisi saat demo.
  const absensiContoh: {
    tanggal: string;
    status: ("HADIR" | "IZIN" | "SAKIT" | "TERLAMBAT")[];
  }[] = [
    { tanggal: "2026-12-14", status: ["HADIR", "HADIR", "HADIR"] },
    { tanggal: "2026-12-15", status: ["HADIR", "IZIN", "HADIR"] },
    { tanggal: "2026-12-16", status: ["TERLAMBAT", "HADIR", "SAKIT"] },
  ];
  for (const hari of absensiContoh) {
    const tanggal = new Date(`${hari.tanggal}T00:00:00Z`);
    for (const [i, siswa] of siswaList.slice(0, 3).entries()) {
      await db.absensiSiswa.upsert({
        where: {
          madrasahId_siswaId_tanggal: {
            madrasahId: madrasah.id,
            siswaId: siswa.id,
            tanggal,
          },
        },
        update: {},
        create: {
          madrasahId: madrasah.id,
          siswaId: siswa.id,
          tanggal,
          status: hari.status[i],
          dicatatOlehId: opsi.adminUserId,
        },
      });
    }
    for (const guru of guruList) {
      await db.absensiGuru.upsert({
        where: {
          madrasahId_guruId_tanggal: {
            madrasahId: madrasah.id,
            guruId: guru.id,
            tanggal,
          },
        },
        update: {},
        create: {
          madrasahId: madrasah.id,
          guruId: guru.id,
          tanggal,
          status: "HADIR",
          jamMasukMenit: 405,
          jamPulangMenit: 840,
        },
      });
    }
  }

  const jurnalAda = await db.jurnalMengajar.findFirst({
    where: {
      madrasahId: madrasah.id,
      guruId: guruUtama.id,
      tanggal: new Date("2026-12-14T00:00:00Z"),
      materi: konfigurasi.materiJurnal,
    },
  });
  if (!jurnalAda) {
    await db.jurnalMengajar.create({
      data: {
        madrasahId: madrasah.id,
        guruId: guruUtama.id,
        rombelId: rombel.id,
        mataPelajaranId: mapelUtama.id,
        tanggal: new Date("2026-12-14T00:00:00Z"),
        materi: konfigurasi.materiJurnal,
        catatan: konfigurasi.catatanJurnal,
      },
    });
  }

  // Nilai contoh: komponen berbobot + nilai tiga siswa + sikap rapor.
  const komponenContoh = [
    { nama: "Tugas 1", jenis: "TUGAS" as const, bobot: 40, nilai: [85, 78, 92] },
    { nama: "UTS", jenis: "UTS" as const, bobot: 60, nilai: [90, 82, 88] },
  ];
  for (const k of komponenContoh) {
    let komponen = await db.komponenNilai.findFirst({
      where: {
        madrasahId: madrasah.id,
        semesterId: semester.id,
        rombelId: rombel.id,
        mataPelajaranId: mapelUtama.id,
        nama: k.nama,
      },
    });
    komponen ??= await db.komponenNilai.create({
      data: {
        madrasahId: madrasah.id,
        semesterId: semester.id,
        rombelId: rombel.id,
        mataPelajaranId: mapelUtama.id,
        guruId: guruUtama.id,
        nama: k.nama,
        jenis: k.jenis,
        bobot: k.bobot,
      },
    });
    for (const [i, siswa] of siswaList.slice(0, 3).entries()) {
      await db.nilaiSiswa.upsert({
        where: {
          komponenNilaiId_siswaId: {
            komponenNilaiId: komponen.id,
            siswaId: siswa.id,
          },
        },
        update: { nilai: k.nilai[i] },
        create: {
          madrasahId: madrasah.id,
          komponenNilaiId: komponen.id,
          siswaId: siswa.id,
          nilai: k.nilai[i],
        },
      });
    }
  }

  await db.sikapRapor.upsert({
    where: {
      madrasahId_siswaId_semesterId: {
        madrasahId: madrasah.id,
        siswaId: siswaDemo.id,
        semesterId: semester.id,
      },
    },
    update: {},
    create: {
      madrasahId: madrasah.id,
      siswaId: siswaDemo.id,
      semesterId: semester.id,
      predikatSikap: "B",
      deskripsiSikap: "Menunjukkan sikap baik dan bertanggung jawab.",
      ekstrakurikuler: "Pramuka (Baik)",
      catatanWali: "Pertahankan semangat belajarnya.",
    },
  });

  // PPDB contoh: gelombang aktif + dua pendaftar yang belum diterima,
  // agar alur penerimaan dapat didemokan langsung.
  let gelombang = await db.gelombangPPDB.findFirst({
    where: { madrasahId: madrasah.id, nama: "Gelombang 1" },
  });
  gelombang ??= await db.gelombangPPDB.create({
    data: {
      madrasahId: madrasah.id,
      tahunAjaranId: tahunAjaran.id,
      jenjangId: jenjangAktif.id,
      nama: "Gelombang 1",
      tanggalMulai: new Date("2026-12-01T00:00:00Z"),
      tanggalSelesai: new Date("2027-06-30T00:00:00Z"),
      kuota: 32,
      isAktif: true,
    },
  });
  const pendaftarContoh = [
    {
      nomorPendaftaran: "PPDB-2026-0001",
      nama: "Calon Siswa Contoh Satu",
      namaWali: "Wali Contoh Satu",
      status: "TERDAFTAR" as const,
    },
    {
      nomorPendaftaran: "PPDB-2026-0002",
      nama: "Calon Siswa Contoh Dua",
      namaWali: "Wali Contoh Dua",
      status: "VERIFIKASI" as const,
    },
  ];
  for (const p of pendaftarContoh) {
    await db.pendaftarPPDB.upsert({
      where: {
        madrasahId_nomorPendaftaran: {
          madrasahId: madrasah.id,
          nomorPendaftaran: p.nomorPendaftaran,
        },
      },
      update: {},
      create: {
        madrasahId: madrasah.id,
        gelombangId: gelombang.id,
        nomorPendaftaran: p.nomorPendaftaran,
        nama: p.nama,
        namaWali: p.namaWali,
        teleponWali: "081200000000",
        noWhatsAppWali: "6281200000000",
        asalSekolah: konfigurasi.asalSekolahPPDB,
        status: p.status,
      },
    });
  }

  // SPP contoh: sebagian, lunas, dan belum lunas.
  const jenisSPP = await db.jenisTagihan.upsert({
    where: { madrasahId_nama: { madrasahId: madrasah.id, nama: "SPP" } },
    update: {},
    create: {
      madrasahId: madrasah.id,
      nama: "SPP",
      deskripsi: "Sumbangan Pembinaan Pendidikan bulanan",
      nominalDefault: konfigurasi.nominalSPP,
      periode: "BULANAN",
      isAktif: true,
    },
  });
  const sppContoh = [
    { status: "SEBAGIAN" as const, terbayar: Math.round(konfigurasi.nominalSPP * 2 / 3 / 5000) * 5000, kwitansi: `KWT-${konfigurasi.awalanId}-0001` },
    { status: "LUNAS" as const, terbayar: konfigurasi.nominalSPP, kwitansi: `KWT-${konfigurasi.awalanId}-0002` },
    { status: "BELUM_LUNAS" as const, terbayar: 0, kwitansi: null },
  ];
  for (const [i, siswa] of siswaList.slice(0, 3).entries()) {
    const contoh = sppContoh[i];
    const tagihan = await db.tagihan.upsert({
      where: {
        madrasahId_siswaId_jenisTagihanId_periodeLabel: {
          madrasahId: madrasah.id,
          siswaId: siswa.id,
          jenisTagihanId: jenisSPP.id,
          periodeLabel: "Desember 2026",
        },
      },
      update: {},
      create: {
        madrasahId: madrasah.id,
        siswaId: siswa.id,
        jenisTagihanId: jenisSPP.id,
        tahunAjaranId: tahunAjaran.id,
        periodeLabel: "Desember 2026",
        nominal: konfigurasi.nominalSPP,
        jatuhTempo: new Date("2026-12-10T00:00:00Z"),
        status: contoh.status,
      },
    });
    if (contoh.terbayar > 0 && contoh.kwitansi) {
      const pembayaran = await db.pembayaran.upsert({
        where: {
          madrasahId_nomorKwitansi: {
            madrasahId: madrasah.id,
            nomorKwitansi: contoh.kwitansi,
          },
        },
        update: {},
        create: {
          madrasahId: madrasah.id,
          tagihanId: tagihan.id,
          tanggal: new Date("2026-12-05T00:00:00Z"),
          jumlah: contoh.terbayar,
          metode: "TUNAI",
          nomorKwitansi: contoh.kwitansi,
          dicatatOlehId: opsi.adminUserId,
        },
      });
      await db.kasTransaksi.upsert({
        where: { pembayaranId: pembayaran.id },
        update: {},
        create: {
          madrasahId: madrasah.id,
          jenis: "MASUK",
          kategori: "SPP",
          tanggal: new Date("2026-12-05T00:00:00Z"),
          jumlah: contoh.terbayar,
          keterangan: `Pembayaran SPP Desember 2026 - ${siswa.nama} (${contoh.kwitansi})`,
          pembayaranId: pembayaran.id,
        },
      });
    }
  }

  const agendaAda = await db.agendaMadrasah.findFirst({
    where: { madrasahId: madrasah.id, judul: "Awal Tahun Ajaran 2026/2027" },
  });
  if (!agendaAda) {
    await db.agendaMadrasah.create({
      data: {
        madrasahId: madrasah.id,
        judul: "Awal Tahun Ajaran 2026/2027",
        jenis: "KEGIATAN",
        tanggalMulai: new Date("2026-07-13T00:00:00Z"),
        deskripsi: "Hari pertama masuk tahun ajaran 2026/2027.",
      },
    });
  }

  // Modul tambahan contoh: perpustakaan, inventaris, persuratan.
  const bukuDemo = konfigurasi.buku.map((b, i) => ({
    ...b,
    penerbit: "Penerbit Demo",
    tahunTerbit: i === 0 ? 2025 : 2024,
    jumlahEksemplar: i === 0 ? 10 : 5,
    lokasiRak: i === 0 ? "A1" : "B1",
  }));
  for (const b of bukuDemo) {
    await db.buku.upsert({
      where: { madrasahId_isbn: { madrasahId: madrasah.id, isbn: b.isbn } },
      update: {},
      create: { madrasahId: madrasah.id, ...b },
    });
  }
  const asetDemo = [
    { kode: "INV-001", nama: "Proyektor Kelas", kategori: "Elektronik", jumlah: 2, lokasi: "Ruang TU", tahunPerolehan: 2025, sumberDana: "BOS" },
    { kode: "INV-002", nama: "Meja Guru", kategori: "Mebel", jumlah: 10, lokasi: "Ruang Guru", tahunPerolehan: 2024, sumberDana: "Yayasan" },
  ];
  for (const a of asetDemo) {
    await db.aset.upsert({
      where: { madrasahId_kode: { madrasahId: madrasah.id, kode: a.kode } },
      update: {},
      create: { madrasahId: madrasah.id, ...a },
    });
  }
  await db.surat.upsert({
    where: { madrasahId_jenis_nomorSurat: { madrasahId: madrasah.id, jenis: "MASUK", nomorSurat: "DEMO/SM/001" } },
    update: {},
    create: {
      madrasahId: madrasah.id, jenis: "MASUK", nomorSurat: "DEMO/SM/001",
      tanggal: new Date("2026-12-01T00:00:00Z"),
      perihal: "Undangan rapat koordinasi (contoh)",
      pengirim: "Kantor Kemenag (contoh)", dicatatOlehId: opsi.adminUserId,
    },
  });
  const nomorSuratKeluar = `001/SK-${konfigurasi.slug.toUpperCase()}/XII/2026`;
  await db.surat.upsert({
    where: { madrasahId_jenis_nomorSurat: { madrasahId: madrasah.id, jenis: "KELUAR", nomorSurat: nomorSuratKeluar } },
    update: {},
    create: {
      madrasahId: madrasah.id, jenis: "KELUAR", nomorSurat: nomorSuratKeluar,
      tanggal: new Date("2026-12-02T00:00:00Z"),
      perihal: "Surat keterangan aktif belajar (contoh)",
      tujuan: "Orang tua/wali siswa (contoh)", dicatatOlehId: opsi.adminUserId,
    },
  });

  // Akun portal siswa & wali demo tertaut ke Siswa Demo Satu.
  const emailSiswa = opsi.emailSiswa ?? konfigurasi.emailSiswa;
  const emailWali = opsi.emailWali ?? konfigurasi.emailWali;
  const hashPortalEfektif = opsi.hashKataSandiRole ?? opsi.hashKataSandiPortal;
  const updatePortal = opsi.perbaruiKataSandiPortal || opsi.perbaruiKataSandiRole
    ? { passwordHash: hashPortalEfektif }
    : {};
  const siswaUser = await db.user.upsert({
    where: { email: emailSiswa },
    update: updatePortal,
    create: {
      email: emailSiswa,
      nama: "Siswa Demo Satu",
      passwordHash: hashPortalEfektif,
    },
  });
  await db.membership.upsert({
    where: {
      userId_madrasahId_role: {
        userId: siswaUser.id,
        madrasahId: madrasah.id,
        role: "SISWA",
      },
    },
    update: { siswaId: siswaDemo.id, isAktif: true },
    create: {
      userId: siswaUser.id,
      madrasahId: madrasah.id,
      role: "SISWA",
      siswaId: siswaDemo.id,
    },
  });
  await db.siswa.update({
    where: { id: siswaDemo.id },
    data: { userId: siswaUser.id },
  });

  let waliDemo = await db.waliMurid.findFirst({
    where: { madrasahId: madrasah.id, siswaId: siswaDemo.id, nama: "Wali Demo" },
  });
  waliDemo ??= await db.waliMurid.create({
    data: {
      madrasahId: madrasah.id,
      siswaId: siswaDemo.id,
      nama: "Wali Demo",
      hubungan: "Orang tua",
      telepon: "081200000000",
      noWhatsApp: "6281200000000",
    },
  });
  const waliUser = await db.user.upsert({
    where: { email: emailWali },
    update: updatePortal,
    create: {
      email: emailWali,
      nama: "Wali Demo",
      passwordHash: hashPortalEfektif,
    },
  });
  await db.membership.upsert({
    where: {
      userId_madrasahId_role: {
        userId: waliUser.id,
        madrasahId: madrasah.id,
        role: "WALI_MURID",
      },
    },
    update: { waliMuridId: waliDemo.id, isAktif: true },
    create: {
      userId: waliUser.id,
      madrasahId: madrasah.id,
      role: "WALI_MURID",
      waliMuridId: waliDemo.id,
    },
  });
  await db.waliMurid.update({
    where: { id: waliDemo.id },
    data: {
      userId: waliUser.id,
      // Nomor fiktif demo; hanya isi bila belum ada agar editan admin
      // demo tidak tertimpa saat generator dijalankan ulang.
      ...(waliDemo.noWhatsApp ? {} : { noWhatsApp: "6281200000000" }),
    },
  });
  if (!siswaDemo.noWhatsApp) {
    await db.siswa.update({
      where: { id: siswaDemo.id },
      data: { noWhatsApp: "6281200000000" },
    });
  }

  // Akun role demo sekolah umum: kepala dan guru (siswa/wali di portal).
  // Create-only kata sandi (kecuali seed eksplisit): menjalankan ulang
  // setup tidak menimpa kata sandi yang sudah ditetapkan Zahra.
  for (const akun of konfigurasi.akunRole ?? []) {
    const hashRole = opsi.hashKataSandiRole ?? opsi.hashKataSandiPortal;
    const penggunaRole = await db.user.upsert({
      where: { email: akun.email },
      update: opsi.perbaruiKataSandiRole ? { passwordHash: hashRole, isAktif: true } : {},
      create: { email: akun.email, nama: akun.nama, passwordHash: hashRole, isAktif: true },
    });
    await db.membership.upsert({
      where: { userId_madrasahId_role: { userId: penggunaRole.id, madrasahId: madrasah.id, role: akun.role } },
      update: { isAktif: true },
      create: { userId: penggunaRole.id, madrasahId: madrasah.id, role: akun.role },
    });
    if (akun.role === "GURU") {
      await db.guru.update({ where: { id: guruUtama.id }, data: { userId: penggunaRole.id, email: akun.email } });
    }
  }

  // Contoh antrean WhatsApp + pengajuan pembayaran demo menunggu
  // persetujuan, idempoten dengan id deterministik yang sama seperti
  // migrasi tahap 2. Tidak dibuat ulang bila contoh sudah ditinjau/
  // ditandai (baris dengan id tersebut sudah ada dalam status apa pun),
  // dan pengajuan contoh tidak dibuat bila tagihan demo sudah lunas.
  const tagihanDemo = await db.tagihan.findFirst({
    where: {
      madrasahId: madrasah.id,
      siswaId: siswaDemo.id,
      periodeLabel: "Desember 2026",
    },
    include: { pembayaran: { select: { jumlah: true, voidedAt: true } } },
  });
  if (tagihanDemo) {
    const terbayarDemo = tagihanDemo.pembayaran
      .filter((p) => !p.voidedAt)
      .reduce((total, p) => total + p.jumlah, 0);
    const sisaDemo = Math.max(
      0,
      tagihanDemo.nominal - tagihanDemo.diskon - terbayarDemo,
    );
    const penempatanDemo = await db.penempatanSiswa.findFirst({
      where: { madrasahId: madrasah.id, siswaId: siswaDemo.id },
      orderBy: { createdAt: "desc" },
      select: { rombelId: true },
    });
    const antreanContohId = `antrean-wa-demo-${konfigurasi.slug}`;
    const antreanAda = await db.antreanNotifikasiWhatsApp.findUnique({
      where: { id: antreanContohId },
      select: { id: true },
    });
    if (!antreanAda && sisaDemo > 0) {
      await db.antreanNotifikasiWhatsApp.create({
        data: {
          id: antreanContohId,
          madrasahId: madrasah.id,
          jenis: "TAGIHAN_SPP",
          status: "MENUNGGU",
          namaPenerima: "Wali Demo",
          nomorWhatsApp: "6281200000000",
          isiPesan: `Assalamu'alaikum Bapak/Ibu Wali Demo. Kami dari ${konfigurasi.nama} mengingatkan tagihan SPP periode Desember 2026 untuk Siswa Demo Satu sebesar Rp${tagihanDemo.nominal - tagihanDemo.diskon}, sisa yang belum terbayar Rp${sisaDemo}. (Contoh antrean demo; nomor tujuan fiktif.) Terima kasih.`,
          siswaId: siswaDemo.id,
          waliMuridId: waliDemo.id,
          rombelId: penempatanDemo?.rombelId ?? null,
          tagihanId: tagihanDemo.id,
        },
      });
    }
    const pengajuanContohId = `pengajuan-demo-${konfigurasi.slug}`;
    const pengajuanAda = await db.pengajuanPembayaran.findUnique({
      where: { id: pengajuanContohId },
      select: { id: true },
    });
    if (!pengajuanAda && sisaDemo >= 50000) {
      await db.pengajuanPembayaran.create({
        data: {
          id: pengajuanContohId,
          madrasahId: madrasah.id,
          tagihanId: tagihanDemo.id,
          siswaId: siswaDemo.id,
          pengajuUserId: waliUser.id,
          nominal: 50000,
          metode: "QRIS_DEMO",
          kodeDemo: "QRIS-DEMO-CONTOH01",
          catatanPengaju:
            "Contoh pengajuan demo dari portal wali (simulasi QRIS demo, bukan pembayaran nyata).",
          status: "MENUNGGU",
        },
      });
    }
  }

  const pengumumanAda = await db.pengumuman.findFirst({
    where: { madrasahId: madrasah.id, judul: konfigurasi.kodeJenjang === "SMP" ? "Selamat datang di portal SIM Sekolah" : "Selamat datang di portal SIM Madrasah" },
  });
  if (!pengumumanAda) {
    const pengumuman = await db.pengumuman.create({
      data: {
        madrasahId: madrasah.id,
        judul: konfigurasi.kodeJenjang === "SMP" ? "Selamat datang di portal SIM Sekolah" : "Selamat datang di portal SIM Madrasah",
        isi: "Siswa dan wali murid kini dapat melihat jadwal, kehadiran, nilai, dan tagihan melalui portal ini.",
        target: "SEMUA",
        dibuatOlehId: opsi.adminUserId,
      },
    });
    await db.notifikasi.createMany({
      data: [siswaUser.id, waliUser.id].map((userId) => ({
        madrasahId: madrasah.id,
        userId,
        judul: `Pengumuman: ${pengumuman.judul}`,
        isi: pengumuman.isi,
        tautan: "/pengumuman",
      })),
    });
  }

  // Contoh CBT + LMS: bank soal, ujian terbit, kelas online, materi, tugas.
  const soalDemo = [
    { id: `soal-demo-${konfigurasi.slug}-1`, jenis: "PILIHAN_GANDA" as const, pertanyaan: "Hasil dari 7 + 5 adalah…", opsi: ["10", "11", "12", "13"], jawabanBenar: "12", kategori: "Bilangan", tingkatKesulitan: "MUDAH" },
    { id: `soal-demo-${konfigurasi.slug}-2`, jenis: "PILIHAN_GANDA" as const, pertanyaan: "Hasil dari 9 × 3 adalah…", opsi: ["24", "27", "29", "32"], jawabanBenar: "27", kategori: "Bilangan", tingkatKesulitan: "SEDANG" },
    { id: `soal-demo-${konfigurasi.slug}-3`, jenis: "ESAI" as const, pertanyaan: "Jelaskan dengan kalimatmu sendiri mengapa kita perlu belajar matematika.", opsi: null, jawabanBenar: null, kategori: "Penalaran", tingkatKesulitan: "SEDANG" },
  ];
  for (const soal of soalDemo) {
    await db.bankSoal.upsert({ where: { id: soal.id }, update: {}, create: { ...soal, opsi: soal.opsi ?? undefined, madrasahId: madrasah.id, mataPelajaranId: mapelUtama.id, guruId: guruUtama.id, dibuatOlehId: opsi.adminUserId, poin: 10 } });
  }
  const ujianDemo = await db.ujian.upsert({
    where: { id: `ujian-demo-${konfigurasi.slug}` }, update: {},
    create: { id: `ujian-demo-${konfigurasi.slug}`, madrasahId: madrasah.id, mataPelajaranId: mapelUtama.id, rombelId: rombel.id, guruId: guruUtama.id, dibuatOlehId: opsi.adminUserId, judul: `Kuis ${konfigurasi.mapel[0].nama} Contoh`, mulaiAt: new Date("2026-12-01T00:00:00Z"), selesaiAt: new Date("2027-06-30T00:00:00Z"), durasiMenit: 30, token: "DEMO", acakSoal: true, acakOpsi: true, status: "TERBIT" },
  });
  for (const [i, soal] of soalDemo.entries()) {
    await db.ujianSoal.upsert({ where: { ujianId_bankSoalId: { ujianId: ujianDemo.id, bankSoalId: soal.id } }, update: {}, create: { ujianId: ujianDemo.id, bankSoalId: soal.id, urutan: i, poin: 10 } });
  }
  const kelasDemo = await db.kelasOnline.upsert({
    where: { id: `kelas-demo-${konfigurasi.slug}` }, update: {},
    create: { id: `kelas-demo-${konfigurasi.slug}`, madrasahId: madrasah.id, mataPelajaranId: mapelUtama.id, rombelId: rombel.id, guruId: guruUtama.id, dibuatOlehId: opsi.adminUserId, judul: `Kelas Online ${konfigurasi.mapel[0].nama} ${rombel.nama}`, deskripsi: "Kelas online contoh untuk demo LMS." },
  });
  await db.materiLms.upsert({ where: { id: `materi-demo-${konfigurasi.slug}` }, update: {}, create: { id: `materi-demo-${konfigurasi.slug}`, kelasOnlineId: kelasDemo.id, judul: "Materi contoh: bilangan dan operasi hitung", isi: "Baca ringkasan materi ini, lalu kerjakan tugas contoh di bawah. Materi dapat berupa teks, tautan, atau berkas PDF/gambar." } });
  await db.tugasLms.upsert({ where: { id: `tugas-demo-${konfigurasi.slug}` }, update: {}, create: { id: `tugas-demo-${konfigurasi.slug}`, kelasOnlineId: kelasDemo.id, judul: "Tugas contoh: latihan soal cerita", deskripsi: "Tulis jawabanmu atau unggah berkas jawaban.", tenggatAt: new Date("2027-06-30T00:00:00Z"), poinMaks: 100 } });
  await db.pengumumanKelas.upsert({ where: { id: `pengumuman-kelas-demo-${konfigurasi.slug}` }, update: {}, create: { id: `pengumuman-kelas-demo-${konfigurasi.slug}`, kelasOnlineId: kelasDemo.id, judul: "Selamat datang di kelas online", isi: "Materi dan tugas akan diumumkan di kelas ini." } });

  return { madrasah, siswaDemo, siswaUser, waliUser };
}
