import { prisma } from "@/lib/prisma";
import { responsCsv, sesiEkspor } from "@/lib/csv";
import { ambilGuruScope, whereSiswaScope } from "@/lib/guru-scope";

export async function GET(): Promise<Response> {
  const sesi = await sesiEkspor(["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA", "GURU"]);
  if (sesi instanceof Response) return sesi;
  // Guru hanya mengekspor siswa rombel ampuan/wali tahun ajaran aktif.
  const scope = await ambilGuruScope(sesi);

  const daftar = await prisma.siswa.findMany({
    where: { madrasahId: sesi.madrasahId, deletedAt: null, ...whereSiswaScope(scope) },
    orderBy: { nama: "asc" },
    include: {
      penempatanSiswa: {
        ...(scope.terbatas
          ? { where: { rombelId: { in: scope.rombelIds }, ...(scope.tahunAjaranId ? { tahunAjaranId: scope.tahunAjaranId } : {}) } }
          : {}),
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          rombel: { include: { tingkat: { include: { jenjang: true } } } },
          tahunAjaran: true,
        },
      },
      waliMurid: { where: { deletedAt: null }, take: 1 },
    },
  });

  const baris: (string | number | null)[][] = [
    ["Nama", "NIS", "NISN", "Jenis Kelamin", "Tanggal Lahir", "Telepon", "Alamat", "Status", "Jenjang", "Tingkat", "Rombel", "Tahun Ajaran", "Nama Wali", "Telepon Wali"],
    ...daftar.map((s) => {
      const p = s.penempatanSiswa[0];
      const wali = s.waliMurid[0];
      return [
        s.nama, s.nis, s.nisn,
        s.jenisKelamin === "LAKI_LAKI" ? "Laki-laki" : s.jenisKelamin === "PEREMPUAN" ? "Perempuan" : null,
        s.tanggalLahir ? s.tanggalLahir.toISOString().slice(0, 10) : null,
        s.telepon, s.alamat, s.status,
        p?.rombel.tingkat.jenjang.kode ?? null,
        p?.rombel.tingkat.nama ?? null,
        p?.rombel.nama ?? null,
        p?.tahunAjaran.nama ?? null,
        wali?.nama ?? null, wali?.telepon ?? null,
      ];
    }),
  ];
  return responsCsv("data-siswa.csv", baris);
}
