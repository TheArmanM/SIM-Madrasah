import type { PrismaClient } from "@prisma/client";

/**
 * Tenant demo bersih untuk bahan demo penjualan, terpisah dari tenant
 * contoh pengujian. Seluruh data di sini fiktif dan aman ditampilkan.
 *
 * Fungsi ini idempoten: aman dijalankan berulang dari seed maupun dari
 * halaman /setup-awal untuk melengkapi data demo yang belum ada, tanpa
 * menggandakan baris. Tenant pelanggan lain tidak pernah disentuh.
 */

export const DEMO_SLUG = "madrasah-demo";
export const DEMO_NAMA = "Madrasah Demo";
export const EMAIL_OPERATOR_AWAL = "admin@sim-madrasah.my.id";
export const EMAIL_ADMIN_DEMO = "demo@sim-madrasah.my.id";
export const EMAIL_SISWA_DEMO = "siswa.demo@sim-madrasah.my.id";
export const EMAIL_WALI_DEMO = "wali.demo@sim-madrasah.my.id";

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
  emailSiswa?: string;
  emailWali?: string;
  /** Seed: samakan kata sandi portal dengan env setiap seed dijalankan. */
  perbaruiKataSandiPortal?: boolean;
}

const JENJANG_STANDAR = [
  { kode: "RA", nama: "Raudhatul Athfal", urutan: 1 },
  { kode: "MI", nama: "Madrasah Ibtidaiyah", urutan: 2 },
  { kode: "MTs", nama: "Madrasah Tsanawiyah", urutan: 3 },
  { kode: "MA", nama: "Madrasah Aliyah", urutan: 4 },
  { kode: "MAK", nama: "Madrasah Aliyah Kejuruan", urutan: 5 },
];

export async function siapkanTenantDemo(
  db: PrismaClient,
  opsi: OpsiTenantDemo,
) {
  const existing = await db.madrasah.findUnique({
    where: { slug: DEMO_SLUG },
  });
  if (existing?.hapusDimintaAt) {
    throw new Error(
      "Tenant demo sedang dalam masa tenggang penghapusan. Batalkan permintaan penghapusannya dulu dari tenant demo.",
    );
  }

  const madrasah = await db.madrasah.upsert({
    where: { slug: DEMO_SLUG },
    update: { nama: DEMO_NAMA, statusLangganan: "AKTIF", isAktif: true, jenjangDiminta: ["MI"], jenjangDikonfirmasi: true },
    create: { nama: DEMO_NAMA, slug: DEMO_SLUG, statusLangganan: "AKTIF", jenjangDiminta: ["MI"], jenjangDikonfirmasi: true },
  });

  // Tenant demo: modul tambahan aktif agar dapat didemokan.
  for (const kode of ["PERPUSTAKAAN", "INVENTARIS", "PERSURATAN"]) {
    await db.madrasahFitur.upsert({
      where: { madrasahId_kode: { madrasahId: madrasah.id, kode } },
      update: { isAktif: true, dinonaktifkanAt: null },
      create: { madrasahId: madrasah.id, kode, isAktif: true },
    });
  }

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

  let jenjangMI = null;
  for (const j of JENJANG_STANDAR) {
    const hasil = await db.jenjang.upsert({
      where: { madrasahId_kode: { madrasahId: madrasah.id, kode: j.kode } },
      update: { isAktif: j.kode === "MI" },
      create: { madrasahId: madrasah.id, ...j, isAktif: j.kode === "MI" },
    });
    if (j.kode === "MI") jenjangMI = hasil;
  }
  if (!jenjangMI) throw new Error("Jenjang MI tenant demo gagal disiapkan.");

  const tingkat = await db.tingkat.upsert({
    where: { jenjangId_nama: { jenjangId: jenjangMI.id, nama: "Kelas 1" } },
    update: {},
    create: {
      madrasahId: madrasah.id,
      jenjangId: jenjangMI.id,
      nama: "Kelas 1",
      urutan: 1,
    },
  });

  const rombel = await db.rombel.upsert({
    where: {
      madrasahId_tahunAjaranId_tingkatId_nama: {
        madrasahId: madrasah.id,
        tahunAjaranId: tahunAjaran.id,
        tingkatId: tingkat.id,
        nama: "1A",
      },
    },
    update: {},
    create: {
      madrasahId: madrasah.id,
      tingkatId: tingkat.id,
      tahunAjaranId: tahunAjaran.id,
      nama: "1A",
      kapasitas: 28,
    },
  });

  const mapelContoh = [
    { kode: "MTK", nama: "Matematika", kelompok: "Umum" },
    { kode: "FIQ", nama: "Fikih", kelompok: "Keagamaan" },
  ];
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
  const mapelMTK = mapelByKode.get("MTK")!;
  const mapelFIQ = mapelByKode.get("FIQ")!;

  const guruContoh = [
    { nip: "DEMO-001", nama: "Guru Demo Satu" },
    { nip: "DEMO-002", nama: "Guru Demo Dua" },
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
  const [guruMTK, guruFIQ] = guruList;

  const siswaContoh = [
    { nis: "DEMO-001", nama: "Siswa Demo Satu" },
    { nis: "DEMO-002", nama: "Siswa Demo Dua" },
    { nis: "DEMO-003", nama: "Siswa Demo Tiga" },
  ];
  const siswaList = [];
  for (const s of siswaContoh) {
    let siswa = await db.siswa.findFirst({
      where: { madrasahId: madrasah.id, nis: s.nis },
    });
    siswa ??= await db.siswa.create({
      data: { madrasahId: madrasah.id, ...s, status: "AKTIF" },
    });
    siswaList.push(siswa);
    await db.penempatanSiswa.upsert({
      where: {
        siswaId_tahunAjaranId: {
          siswaId: siswa.id,
          tahunAjaranId: tahunAjaran.id,
        },
      },
      update: { rombelId: rombel.id },
      create: {
        madrasahId: madrasah.id,
        siswaId: siswa.id,
        rombelId: rombel.id,
        tahunAjaranId: tahunAjaran.id,
      },
    });
  }
  const siswaDemo = siswaList[0];

  for (const [guru, mapel] of [
    [guruMTK, mapelMTK],
    [guruFIQ, mapelFIQ],
  ] as const) {
    await db.pengampuMapel.upsert({
      where: {
        guruId_mataPelajaranId_rombelId_tahunAjaranId: {
          guruId: guru.id,
          mataPelajaranId: mapel.id,
          rombelId: rombel.id,
          tahunAjaranId: tahunAjaran.id,
        },
      },
      update: {},
      create: {
        madrasahId: madrasah.id,
        guruId: guru.id,
        mataPelajaranId: mapel.id,
        rombelId: rombel.id,
        tahunAjaranId: tahunAjaran.id,
      },
    });
  }

  const ruang = await db.ruang.upsert({
    where: { madrasahId_nama: { madrasahId: madrasah.id, nama: "Ruang 1A" } },
    update: {},
    create: { madrasahId: madrasah.id, nama: "Ruang 1A", kapasitas: 28 },
  });

  const jadwalContoh = [
    { guru: guruMTK, mapel: mapelMTK, hari: "SENIN" as const, mulai: 420, selesai: 465 },
    { guru: guruFIQ, mapel: mapelFIQ, hari: "SENIN" as const, mulai: 465, selesai: 510 },
  ];
  for (const j of jadwalContoh) {
    const ada = await db.jadwalPelajaran.findFirst({
      where: {
        madrasahId: madrasah.id,
        tahunAjaranId: tahunAjaran.id,
        semesterId: semester.id,
        rombelId: rombel.id,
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
          rombelId: rombel.id,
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
    for (const [i, siswa] of siswaList.entries()) {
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
      guruId: guruMTK.id,
      tanggal: new Date("2026-12-14T00:00:00Z"),
      materi: "Penjumlahan bilangan sampai 20 (contoh)",
    },
  });
  if (!jurnalAda) {
    await db.jurnalMengajar.create({
      data: {
        madrasahId: madrasah.id,
        guruId: guruMTK.id,
        rombelId: rombel.id,
        mataPelajaranId: mapelMTK.id,
        tanggal: new Date("2026-12-14T00:00:00Z"),
        materi: "Penjumlahan bilangan sampai 20 (contoh)",
        catatan: "Siswa berlatih dengan benda konkret.",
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
        mataPelajaranId: mapelMTK.id,
        nama: k.nama,
      },
    });
    komponen ??= await db.komponenNilai.create({
      data: {
        madrasahId: madrasah.id,
        semesterId: semester.id,
        rombelId: rombel.id,
        mataPelajaranId: mapelMTK.id,
        guruId: guruMTK.id,
        nama: k.nama,
        jenis: k.jenis,
        bobot: k.bobot,
      },
    });
    for (const [i, siswa] of siswaList.entries()) {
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
      jenjangId: jenjangMI.id,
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
        asalSekolah: "RA Contoh",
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
      nominalDefault: 150000,
      periode: "BULANAN",
      isAktif: true,
    },
  });
  const sppContoh = [
    { status: "SEBAGIAN" as const, terbayar: 100000, kwitansi: "KWT-DEMO-0001" },
    { status: "LUNAS" as const, terbayar: 150000, kwitansi: "KWT-DEMO-0002" },
    { status: "BELUM_LUNAS" as const, terbayar: 0, kwitansi: null },
  ];
  for (const [i, siswa] of siswaList.entries()) {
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
        nominal: 150000,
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
  const bukuDemo = [
    { isbn: "9786020000001", judul: "Matematika untuk Madrasah Ibtidaiyah", penulis: "Tim Penulis", penerbit: "Penerbit Demo", tahunTerbit: 2025, kategori: "Pelajaran", jumlahEksemplar: 10, lokasiRak: "A1" },
    { isbn: "9786020000002", judul: "Fikih Ibadah", penulis: "Ustadz Demo", penerbit: "Penerbit Demo", tahunTerbit: 2024, kategori: "Keagamaan", jumlahEksemplar: 5, lokasiRak: "B1" },
  ];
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
  await db.surat.upsert({
    where: { madrasahId_jenis_nomorSurat: { madrasahId: madrasah.id, jenis: "KELUAR", nomorSurat: "001/SK-MADRASAH-DEMO/XII/2026" } },
    update: {},
    create: {
      madrasahId: madrasah.id, jenis: "KELUAR", nomorSurat: "001/SK-MADRASAH-DEMO/XII/2026",
      tanggal: new Date("2026-12-02T00:00:00Z"),
      perihal: "Surat keterangan aktif belajar (contoh)",
      tujuan: "Orang tua/wali siswa (contoh)", dicatatOlehId: opsi.adminUserId,
    },
  });

  // Akun portal siswa & wali demo tertaut ke Siswa Demo Satu.
  const emailSiswa = opsi.emailSiswa ?? EMAIL_SISWA_DEMO;
  const emailWali = opsi.emailWali ?? EMAIL_WALI_DEMO;
  const updatePortal = opsi.perbaruiKataSandiPortal
    ? { passwordHash: opsi.hashKataSandiPortal }
    : {};
  const siswaUser = await db.user.upsert({
    where: { email: emailSiswa },
    update: updatePortal,
    create: {
      email: emailSiswa,
      nama: "Siswa Demo Satu",
      passwordHash: opsi.hashKataSandiPortal,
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
    },
  });
  const waliUser = await db.user.upsert({
    where: { email: emailWali },
    update: updatePortal,
    create: {
      email: emailWali,
      nama: "Wali Demo",
      passwordHash: opsi.hashKataSandiPortal,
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
    data: { userId: waliUser.id },
  });

  const pengumumanAda = await db.pengumuman.findFirst({
    where: { madrasahId: madrasah.id, judul: "Selamat datang di portal SIM Madrasah" },
  });
  if (!pengumumanAda) {
    const pengumuman = await db.pengumuman.create({
      data: {
        madrasahId: madrasah.id,
        judul: "Selamat datang di portal SIM Madrasah",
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

  return { madrasah, siswaDemo, siswaUser, waliUser };
}
