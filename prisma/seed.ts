import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Password seed wajib diset lewat env agar tidak ada kredensial
// bawaan yang diketahui publik di repository ini.
function requiredPassword(name: string): string {
  const value = process.env[name];
  if (!value || value.length < 8) {
    throw new Error(`${name} wajib diset (minimal 8 karakter) sebelum seed.`);
  }
  return value;
}

const operatorEmail =
  process.env.SEED_OPERATOR_EMAIL ??
  process.env.SEED_SUPERADMIN_EMAIL ??
  "operator@sim-madrasah.local";
const operatorPassword = requiredPassword(
  process.env.SEED_OPERATOR_PASSWORD
    ? "SEED_OPERATOR_PASSWORD"
    : "SEED_SUPERADMIN_PASSWORD",
);
const adminEmail =
  process.env.SEED_ADMIN_EMAIL ?? "admin@demo.sim-madrasah.local";
const adminPassword = requiredPassword("SEED_ADMIN_PASSWORD");

async function main() {
  // Operator platform: tidak menjadi anggota tenant mana pun dan tidak
  // dapat membuka isi data madrasah tanpa izin bantuan sementara.
  const operator = await prisma.user.upsert({
    where: { email: operatorEmail },
    update: { isOperator: true, nama: "Operator Platform" },
    create: {
      email: operatorEmail,
      nama: "Operator Platform",
      passwordHash: await bcrypt.hash(operatorPassword, 10),
      isOperator: true,
    },
  });
  void operator;

  const madrasah = await prisma.madrasah.upsert({
    where: { slug: "madrasah-demo" },
    update: {},
    create: { nama: "Madrasah Demo", slug: "madrasah-demo", statusLangganan: "AKTIF" },
  });

  // Tenant demo: modul tambahan aktif agar dapat didemokan.
  for (const kode of ["PERPUSTAKAAN", "INVENTARIS", "PERSURATAN"]) {
    await prisma.madrasahFitur.upsert({
      where: { madrasahId_kode: { madrasahId: madrasah.id, kode } },
      update: { isAktif: true },
      create: { madrasahId: madrasah.id, kode, isAktif: true },
    });
  }

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      nama: "Admin Madrasah Demo",
      passwordHash: await bcrypt.hash(adminPassword, 10),
    },
  });

  await prisma.membership.upsert({
    where: {
      userId_madrasahId_role: {
        userId: admin.id,
        madrasahId: madrasah.id,
        role: "ADMIN_MADRASAH",
      },
    },
    update: {},
    create: {
      userId: admin.id,
      madrasahId: madrasah.id,
      role: "ADMIN_MADRASAH",
    },
  });

  const tahunAjaran = await prisma.tahunAjaran.upsert({
    where: {
      madrasahId_nama: { madrasahId: madrasah.id, nama: "2026/2027" },
    },
    update: { isAktif: true },
    create: { madrasahId: madrasah.id, nama: "2026/2027", isAktif: true },
  });

  const semester = await prisma.semester.upsert({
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

  const jenjangContoh = [
    { kode: "RA", nama: "Raudhatul Athfal", urutan: 1 },
    { kode: "MI", nama: "Madrasah Ibtidaiyah", urutan: 2 },
    { kode: "MTs", nama: "Madrasah Tsanawiyah", urutan: 3 },
    { kode: "MA", nama: "Madrasah Aliyah", urutan: 4 },
    { kode: "MAK", nama: "Madrasah Aliyah Kejuruan", urutan: 5 },
  ];
  let jenjangMI = null;
  for (const j of jenjangContoh) {
    const hasil = await prisma.jenjang.upsert({
      where: { madrasahId_kode: { madrasahId: madrasah.id, kode: j.kode } },
      update: {},
      create: { madrasahId: madrasah.id, ...j },
    });
    if (j.kode === "MI") jenjangMI = hasil;
  }

  if (jenjangMI) {
    const tingkat = await prisma.tingkat.upsert({
      where: { jenjangId_nama: { jenjangId: jenjangMI.id, nama: "Kelas 1" } },
      update: {},
      create: {
        madrasahId: madrasah.id,
        jenjangId: jenjangMI.id,
        nama: "Kelas 1",
        urutan: 1,
      },
    });

    const rombel = await prisma.rombel.upsert({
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

    const mapel = await prisma.mataPelajaran.upsert({
      where: { madrasahId_kode: { madrasahId: madrasah.id, kode: "MTK" } },
      update: {},
      create: {
        madrasahId: madrasah.id,
        kode: "MTK",
        nama: "Matematika",
        kelompok: "Umum",
      },
    });

    let guru = await prisma.guru.findFirst({
      where: { madrasahId: madrasah.id, nip: "DEMO-001" },
    });
    guru ??= await prisma.guru.create({
      data: { madrasahId: madrasah.id, nip: "DEMO-001", nama: "Guru Demo" },
    });

    let siswa = await prisma.siswa.findFirst({
      where: { madrasahId: madrasah.id, nis: "DEMO-001" },
    });
    siswa ??= await prisma.siswa.create({
      data: { madrasahId: madrasah.id, nis: "DEMO-001", nama: "Siswa Demo" },
    });

    await prisma.penempatanSiswa.upsert({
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

    await prisma.pengampuMapel.upsert({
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
    const ruang = await prisma.ruang.upsert({
      where: { madrasahId_nama: { madrasahId: madrasah.id, nama: "Ruang 1A" } },
      update: {},
      create: { madrasahId: madrasah.id, nama: "Ruang 1A", kapasitas: 28 },
    });

    const jadwalAda = await prisma.jadwalPelajaran.findFirst({
      where: {
        madrasahId: madrasah.id,
        tahunAjaranId: tahunAjaran.id,
        semesterId: semester.id,
        rombelId: rombel.id,
        mataPelajaranId: mapel.id,
        guruId: guru.id,
        hari: "SENIN",
        jamMulaiMenit: 420,
      },
    });
    if (!jadwalAda) {
      await prisma.jadwalPelajaran.create({
        data: {
          madrasahId: madrasah.id,
          tahunAjaranId: tahunAjaran.id,
          semesterId: semester.id,
          rombelId: rombel.id,
          mataPelajaranId: mapel.id,
          guruId: guru.id,
          ruangId: ruang.id,
          hari: "SENIN",
          jamMulaiMenit: 420, // 07.00
          jamSelesaiMenit: 465, // 07.45
        },
      });
    }
    // Tahap 3: KKM, komponen nilai, nilai, dan sikap rapor contoh.
    await prisma.kkmMapel.upsert({
      where: {
        madrasahId_mataPelajaranId: {
          madrasahId: madrasah.id,
          mataPelajaranId: mapel.id,
        },
      },
      update: { kkm: 75 },
      create: { madrasahId: madrasah.id, mataPelajaranId: mapel.id, kkm: 75 },
    });

    const komponenContoh = [
      { nama: "Tugas 1", jenis: "TUGAS" as const, bobot: 40, nilai: 85 },
      { nama: "UTS", jenis: "UTS" as const, bobot: 60, nilai: 90 },
    ];
    for (const k of komponenContoh) {
      let komponen = await prisma.komponenNilai.findFirst({
        where: {
          madrasahId: madrasah.id,
          semesterId: semester.id,
          rombelId: rombel.id,
          mataPelajaranId: mapel.id,
          nama: k.nama,
        },
      });
      komponen ??= await prisma.komponenNilai.create({
        data: {
          madrasahId: madrasah.id,
          semesterId: semester.id,
          rombelId: rombel.id,
          mataPelajaranId: mapel.id,
          guruId: guru.id,
          nama: k.nama,
          jenis: k.jenis,
          bobot: k.bobot,
        },
      });
      await prisma.nilaiSiswa.upsert({
        where: {
          komponenNilaiId_siswaId: {
            komponenNilaiId: komponen.id,
            siswaId: siswa.id,
          },
        },
        update: { nilai: k.nilai },
        create: {
          madrasahId: madrasah.id,
          komponenNilaiId: komponen.id,
          siswaId: siswa.id,
          nilai: k.nilai,
        },
      });
    }

    await prisma.sikapRapor.upsert({
      where: {
        madrasahId_siswaId_semesterId: {
          madrasahId: madrasah.id,
          siswaId: siswa.id,
          semesterId: semester.id,
        },
      },
      update: {},
      create: {
        madrasahId: madrasah.id,
        siswaId: siswa.id,
        semesterId: semester.id,
        predikatSikap: "B",
        deskripsiSikap: "Menunjukkan sikap baik dan bertanggung jawab.",
        ekstrakurikuler: "Pramuka (Baik)",
        catatanWali: "Pertahankan semangat belajarnya.",
      },
    });
  }

  // Tahap 4: gelombang PPDB + pendaftar contoh.
  let gelombang = await prisma.gelombangPPDB.findFirst({
    where: { madrasahId: madrasah.id, nama: "Gelombang 1" },
  });
  gelombang ??= await prisma.gelombangPPDB.create({
    data: {
      madrasahId: madrasah.id,
      tahunAjaranId: tahunAjaran.id,
      jenjangId: jenjangMI?.id ?? null,
      nama: "Gelombang 1",
      tanggalMulai: new Date("2026-12-01T00:00:00Z"),
      tanggalSelesai: new Date("2027-06-30T00:00:00Z"),
      kuota: 32,
      isAktif: true,
    },
  });
  await prisma.pendaftarPPDB.upsert({
    where: {
      madrasahId_nomorPendaftaran: {
        madrasahId: madrasah.id,
        nomorPendaftaran: "PPDB-2026-0001",
      },
    },
    update: {},
    create: {
      madrasahId: madrasah.id,
      gelombangId: gelombang.id,
      nomorPendaftaran: "PPDB-2026-0001",
      nama: "Calon Siswa Contoh",
      namaWali: "Wali Contoh",
      teleponWali: "081200000000",
      asalSekolah: "RA Contoh",
    },
  });

  // Tahap 5: jenis tagihan SPP + tagihan & pembayaran contoh.
  const jenisSPP = await prisma.jenisTagihan.upsert({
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
  const siswaDemo = await prisma.siswa.findFirst({
    where: { madrasahId: madrasah.id, nis: "DEMO-001" },
  });
  if (siswaDemo) {
    const tagihanDemo = await prisma.tagihan.upsert({
      where: {
        madrasahId_siswaId_jenisTagihanId_periodeLabel: {
          madrasahId: madrasah.id,
          siswaId: siswaDemo.id,
          jenisTagihanId: jenisSPP.id,
          periodeLabel: "Desember 2026",
        },
      },
      update: {},
      create: {
        madrasahId: madrasah.id,
        siswaId: siswaDemo.id,
        jenisTagihanId: jenisSPP.id,
        tahunAjaranId: tahunAjaran.id,
        periodeLabel: "Desember 2026",
        nominal: 150000,
        jatuhTempo: new Date("2026-12-10T00:00:00Z"),
        status: "SEBAGIAN",
      },
    });
    const pembayaranDemo = await prisma.pembayaran.upsert({
      where: {
        madrasahId_nomorKwitansi: {
          madrasahId: madrasah.id,
          nomorKwitansi: "KWT-2026-0001",
        },
      },
      update: {},
      create: {
        madrasahId: madrasah.id,
        tagihanId: tagihanDemo.id,
        tanggal: new Date("2026-12-05T00:00:00Z"),
        jumlah: 100000,
        metode: "TUNAI",
        nomorKwitansi: "KWT-2026-0001",
        dicatatOlehId: admin.id,
      },
    });
    await prisma.kasTransaksi.upsert({
      where: { pembayaranId: pembayaranDemo.id },
      update: {},
      create: {
        madrasahId: madrasah.id,
        jenis: "MASUK",
        kategori: "SPP",
        tanggal: new Date("2026-12-05T00:00:00Z"),
        jumlah: 100000,
        keterangan: "Pembayaran SPP Desember 2026 - Siswa Demo (KWT-2026-0001)",
        pembayaranId: pembayaranDemo.id,
      },
    });
  }

  const agendaAda = await prisma.agendaMadrasah.findFirst({
    where: { madrasahId: madrasah.id, judul: "Awal Tahun Ajaran 2026/2027" },
  });
  if (!agendaAda) {
    await prisma.agendaMadrasah.create({
      data: {
        madrasahId: madrasah.id,
        judul: "Awal Tahun Ajaran 2026/2027",
        jenis: "KEGIATAN",
        tanggalMulai: new Date("2026-07-13T00:00:00Z"),
        deskripsi: "Hari pertama masuk tahun ajaran 2026/2027.",
      },
    });
  }


  // Tahap 6: contoh perpustakaan, inventaris, persuratan.
  const bukuDemo = [
    { isbn: "9786020000001", judul: "Matematika untuk Madrasah Aliyah", penulis: "Tim Penulis", penerbit: "Penerbit Demo", tahunTerbit: 2025, kategori: "Pelajaran", jumlahEksemplar: 10, lokasiRak: "A1" },
    { isbn: "9786020000002", judul: "Fikih Ibadah", penulis: "Ustadz Demo", penerbit: "Penerbit Demo", tahunTerbit: 2024, kategori: "Keagamaan", jumlahEksemplar: 5, lokasiRak: "B1" },
  ];
  for (const b of bukuDemo) {
    await prisma.buku.upsert({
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
    await prisma.aset.upsert({
      where: { madrasahId_kode: { madrasahId: madrasah.id, kode: a.kode } },
      update: {},
      create: { madrasahId: madrasah.id, ...a },
    });
  }
  await prisma.surat.upsert({
    where: { madrasahId_jenis_nomorSurat: { madrasahId: madrasah.id, jenis: "MASUK", nomorSurat: "DEMO/SM/001" } },
    update: {},
    create: {
      madrasahId: madrasah.id, jenis: "MASUK", nomorSurat: "DEMO/SM/001",
      tanggal: new Date("2026-12-01T00:00:00Z"),
      perihal: "Undangan rapat koordinasi (contoh)",
      pengirim: "Kantor Kemenag (contoh)", dicatatOlehId: admin.id,
    },
  });
  await prisma.surat.upsert({
    where: { madrasahId_jenis_nomorSurat: { madrasahId: madrasah.id, jenis: "KELUAR", nomorSurat: "001/SK-MADRASAH-DEMO/XII/2026" } },
    update: {},
    create: {
      madrasahId: madrasah.id, jenis: "KELUAR", nomorSurat: "001/SK-MADRASAH-DEMO/XII/2026",
      tanggal: new Date("2026-12-02T00:00:00Z"),
      perihal: "Surat keterangan aktif belajar (contoh)",
      tujuan: "Orang tua/wali siswa (contoh)", dicatatOlehId: admin.id,
    },
  });

  // Tahap 7: akun portal siswa & wali demo tertaut + pengumuman contoh.
  // Password memakai SEED_ADMIN_PASSWORD (env seed yang sudah ada).
  if (siswaDemo) {
    const siswaUser = await prisma.user.upsert({
      where: {
        email: process.env.SEED_SISWA_EMAIL ?? "siswa@demo.sim-madrasah.local",
      },
      update: {},
      create: {
        email: process.env.SEED_SISWA_EMAIL ?? "siswa@demo.sim-madrasah.local",
        nama: "Siswa Demo",
        passwordHash: await bcrypt.hash(adminPassword, 10),
      },
    });
    await prisma.membership.upsert({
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
    await prisma.siswa.update({
      where: { id: siswaDemo.id },
      data: { userId: siswaUser.id },
    });

    let waliDemo = await prisma.waliMurid.findFirst({
      where: { madrasahId: madrasah.id, siswaId: siswaDemo.id, nama: "Wali Demo" },
    });
    waliDemo ??= await prisma.waliMurid.create({
      data: {
        madrasahId: madrasah.id,
        siswaId: siswaDemo.id,
        nama: "Wali Demo",
        hubungan: "Orang tua",
        telepon: "081200000000",
      },
    });
    const waliUser = await prisma.user.upsert({
      where: {
        email: process.env.SEED_WALI_EMAIL ?? "wali@demo.sim-madrasah.local",
      },
      update: {},
      create: {
        email: process.env.SEED_WALI_EMAIL ?? "wali@demo.sim-madrasah.local",
        nama: "Wali Demo",
        passwordHash: await bcrypt.hash(adminPassword, 10),
      },
    });
    await prisma.membership.upsert({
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
    await prisma.waliMurid.update({
      where: { id: waliDemo.id },
      data: { userId: waliUser.id },
    });

    const pengumumanAda = await prisma.pengumuman.findFirst({
      where: { madrasahId: madrasah.id, judul: "Selamat datang di portal SIM Madrasah" },
    });
    if (!pengumumanAda) {
      const pengumuman = await prisma.pengumuman.create({
        data: {
          madrasahId: madrasah.id,
          judul: "Selamat datang di portal SIM Madrasah",
          isi: "Siswa dan wali murid kini dapat melihat jadwal, kehadiran, nilai, dan tagihan melalui portal ini.",
          target: "SEMUA",
          dibuatOlehId: admin.id,
        },
      });
      await prisma.notifikasi.createMany({
        data: [siswaUser.id, waliUser.id].map((userId) => ({
          madrasahId: madrasah.id,
          userId,
          judul: `Pengumuman: ${pengumuman.judul}`,
          isi: pengumuman.isi,
          tautan: "/pengumuman",
        })),
      });
    }
  }

  console.log("Seed selesai.");
  console.log(`Operator    : ${operator.email}`);
  console.log(`Admin demo  : ${admin.email} (Madrasah Demo)`);
  console.log("Portal demo : siswa@demo.sim-madrasah.local & wali@demo.sim-madrasah.local (password SEED_ADMIN_PASSWORD)");
  console.log("Password dari env SEED_*_PASSWORD (default dev wajib diganti).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
