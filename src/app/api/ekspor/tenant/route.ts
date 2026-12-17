import { prisma } from "@/lib/prisma";
import { sesiEkspor } from "@/lib/csv";
import { catatAudit } from "@/lib/audit";
import { getSession } from "@/lib/auth";


// Query ekspor dijalankan berurutan, bukan 50+ query paralel sekaligus
// yang membebani pool koneksi dan bisa gagal 500. Ekspor jarang
// dilakukan, jadi keandalan lebih penting daripada kecepatan.
async function jalankanBerbatch<T extends readonly unknown[]>(
  tugas: { [K in keyof T]: () => Promise<T[K]> },
): Promise<T> {
  const hasil: unknown[] = [];
  for (const t of tugas) {
    hasil.push(await t());
  }
  return hasil as unknown as T;
}

// Ekspor seluruh data tenant oleh Admin/Kepala Madrasah dalam satu JSON
// portabel. Kata sandi/hash tidak pernah ikut. Operator bantuan tidak
// dapat mengekspor. Tetap tersedia saat langganan nonaktif/minta hapus.
export async function GET(): Promise<Response> {
  const sesi = await sesiEkspor(["ADMIN_MADRASAH", "KEPALA_MADRASAH"], {
    izinkanNonaktif: true,
    larangBantuan: true,
  });
  if (sesi instanceof Response) return sesi;
  const { madrasahId } = sesi;
  const session = await getSession();

  const where = { madrasahId };
  const [
    madrasah,
    memberships,
    tahunAjaran,
    semester,
    jenjang,
    tingkat,
    rombel,
    mataPelajaran,
    guru,
    siswa,
    waliMurid,
    penempatanSiswa,
    pengampuMapel,
    ruang,
    jadwalPelajaran,
    absensiSiswa,
    absensiGuru,
    jurnalMengajar,
    agendaMadrasah,
    kkmMapel,
    komponenNilai,
    nilaiSiswa,
    sikapRapor,
    gelombangPPDB,
    pendaftarPPDB,
    jenisTagihan,
    tagihan,
    pembayaran,
    kasTransaksi,
    buku,
    peminjamanBuku,
    aset,
    peminjamanAset,
    surat,
    pengumuman,
    izinAksesBantuan,
    fiturTambahan,
    berkas,
    landingMadrasah,
    antreanWhatsApp,
    templateWhatsApp,
    pengajuanPembayaran,
    domainKhusus,
    notifikasi,
    bankSoal,
    ujian,
    ujianSoal,
    pengerjaanUjian,
    jawabanUjian,
    kelasOnline,
    materiLms,
    tugasLms,
    pengumpulanTugas,
    pengumumanKelas,
    auditLogs,
  ] = await jalankanBerbatch([
    () => prisma.madrasah.findUnique({ where: { id: madrasahId } }),
    () => prisma.membership.findMany({
      where,
      include: {
        user: { select: { id: true, email: true, nama: true, isAktif: true } },
      },
    }),
    () => prisma.tahunAjaran.findMany({ where }),
    () => prisma.semester.findMany({ where }),
    () => prisma.jenjang.findMany({ where }),
    () => prisma.tingkat.findMany({ where }),
    () => prisma.rombel.findMany({ where }),
    () => prisma.mataPelajaran.findMany({ where }),
    () => prisma.guru.findMany({ where }),
    () => prisma.siswa.findMany({ where }),
    () => prisma.waliMurid.findMany({ where }),
    () => prisma.penempatanSiswa.findMany({ where }),
    () => prisma.pengampuMapel.findMany({ where }),
    () => prisma.ruang.findMany({ where }),
    () => prisma.jadwalPelajaran.findMany({ where }),
    () => prisma.absensiSiswa.findMany({ where }),
    () => prisma.absensiGuru.findMany({ where }),
    () => prisma.jurnalMengajar.findMany({ where }),
    () => prisma.agendaMadrasah.findMany({ where }),
    () => prisma.kkmMapel.findMany({ where }),
    () => prisma.komponenNilai.findMany({ where }),
    () => prisma.nilaiSiswa.findMany({ where }),
    () => prisma.sikapRapor.findMany({ where }),
    () => prisma.gelombangPPDB.findMany({ where }),
    () => prisma.pendaftarPPDB.findMany({ where }),
    () => prisma.jenisTagihan.findMany({ where }),
    () => prisma.tagihan.findMany({ where }),
    () => prisma.pembayaran.findMany({ where }),
    () => prisma.kasTransaksi.findMany({ where }),
    () => prisma.buku.findMany({ where }),
    () => prisma.peminjamanBuku.findMany({ where }),
    () => prisma.aset.findMany({ where }),
    () => prisma.peminjamanAset.findMany({ where }),
    () => prisma.surat.findMany({ where }),
    () => prisma.pengumuman.findMany({ where }),
    () => prisma.izinAksesBantuan.findMany({
      where,
      include: {
        operator: { select: { email: true, nama: true } },
        diberikanOleh: { select: { email: true, nama: true } },
      },
    }),
    () => prisma.madrasahFitur.findMany({ where }),
    // Metadata berkas saja; isi biner diunduh terpisah per berkas dari
    // menu Berkas & Foto agar JSON ekspor tetap ringan dan portabel.
    () => prisma.berkas.findMany({ where: { ...where, deletedAt: null } }),
    () => prisma.landingMadrasah.findUnique({
      where: { madrasahId },
      include: { galeri: true },
    }),
    () => prisma.antreanNotifikasiWhatsApp.findMany({ where }),
    () => prisma.templatePesanWhatsApp.findMany({ where }),
    () => prisma.pengajuanPembayaran.findMany({ where }),
    () => prisma.domainKhususMadrasah.findMany({ where }),
    () => prisma.notifikasi.findMany({ where }),
    () => prisma.bankSoal.findMany({ where }),
    () => prisma.ujian.findMany({ where }),
    () => prisma.ujianSoal.findMany({ where: { ujian: { madrasahId } } }),
    () => prisma.pengerjaanUjian.findMany({ where: { ujian: { madrasahId } } }),
    () => prisma.jawabanUjian.findMany({ where: { pengerjaan: { ujian: { madrasahId } } } }),
    () => prisma.kelasOnline.findMany({ where }),
    () => prisma.materiLms.findMany({ where: { kelasOnline: { madrasahId } } }),
    () => prisma.tugasLms.findMany({ where: { kelasOnline: { madrasahId } } }),
    () => prisma.pengumpulanTugas.findMany({ where: { tugas: { kelasOnline: { madrasahId } } } }),
    () => prisma.pengumumanKelas.findMany({ where: { kelasOnline: { madrasahId } } }),
    () => prisma.auditLog.findMany({ where, orderBy: { createdAt: "asc" } }),
  ]);

  if (!madrasah) return new Response("Madrasah tidak ditemukan.", { status: 404 });

  const data = {
    format: "sim-madrasah-ekspor-tenant",
    versi: 1,
    dieksporAt: new Date().toISOString(),
    madrasah,
    memberships,
    tahunAjaran,
    semester,
    jenjang,
    tingkat,
    rombel,
    mataPelajaran,
    guru,
    siswa,
    waliMurid,
    penempatanSiswa,
    pengampuMapel,
    ruang,
    jadwalPelajaran,
    absensiSiswa,
    absensiGuru,
    jurnalMengajar,
    agendaMadrasah,
    kkmMapel,
    komponenNilai,
    nilaiSiswa,
    sikapRapor,
    gelombangPPDB,
    pendaftarPPDB,
    jenisTagihan,
    tagihan,
    pembayaran,
    kasTransaksi,
    buku,
    peminjamanBuku,
    aset,
    peminjamanAset,
    surat,
    pengumuman,
    izinAksesBantuan,
    fiturTambahan,
    berkas,
    landingMadrasah,
    antreanWhatsApp,
    templateWhatsApp,
    pengajuanPembayaran,
    domainKhusus,
    notifikasi,
    bankSoal,
    ujian,
    ujianSoal,
    pengerjaanUjian,
    jawabanUjian,
    kelasOnline,
    materiLms,
    tugasLms,
    pengumpulanTugas,
    pengumumanKelas,
    auditLogs,
  };

  await catatAudit({
    madrasahId,
    userId: session?.userId,
    aksi: "EKSPOR_DATA_TENANT",
    entitas: "Madrasah",
    entitasId: madrasahId,
    detail: { format: "json", versi: 1 },
  });

  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="ekspor-${madrasah.slug}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
