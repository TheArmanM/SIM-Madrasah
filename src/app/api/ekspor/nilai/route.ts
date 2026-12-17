import { prisma } from "@/lib/prisma";
import { responsCsv, sesiEkspor } from "@/lib/csv";
import { konteksAktif, predikat, rekapNilaiRombel } from "@/lib/nilai";
import { ambilGuruScope, saringRekapMapel, scopeMapelUntukRombel, whereRombelScope } from "@/lib/guru-scope";

export async function GET(): Promise<Response> {
  const sesi = await sesiEkspor(["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA", "GURU"]);
  if (sesi instanceof Response) return sesi;
  const madrasahId = sesi.madrasahId;
  const scope = await ambilGuruScope(sesi);
  const { tahunAjaran, semester } = await konteksAktif(madrasahId);
  if (!semester || !tahunAjaran) {
    return responsCsv("rekap-nilai.csv", [["Semester aktif belum diatur."]]);
  }

  const rombelList = await prisma.rombel.findMany({
    where: { madrasahId, deletedAt: null, tahunAjaranId: tahunAjaran.id, ...whereRombelScope(scope) },
    orderBy: { nama: "asc" },
    include: { tingkat: { include: { jenjang: true } } },
  });

  const perRombel = await Promise.all(
    rombelList.map(async (r) => {
      const mentah = await rekapNilaiRombel({
        madrasahId, semesterId: semester.id, rombelId: r.id,
        tahunAjaranId: r.tahunAjaranId,
      });
      return {
        rombel: r,
        // Guru: hanya kolom mapel ampuan per rombel, rata-rata dihitung ulang.
        rekap: saringRekapMapel(mentah.mapelList, mentah.baris, scopeMapelUntukRombel(scope, r.id)),
      };
    }),
  );
  const mapelMap = new Map<string, string>();
  for (const { rekap } of perRombel) {
    for (const m of rekap.mapelList) mapelMap.set(m.id, m.nama);
  }
  const mapelIds = [...mapelMap.keys()].sort((a, b) =>
    (mapelMap.get(a) ?? "").localeCompare(mapelMap.get(b) ?? ""),
  );
  const angka = (v: number | null | undefined) =>
    v === null || v === undefined ? null : Number(v.toFixed(1));

  const baris: (string | number | null)[][] = [
    ["Tahun Ajaran", "Semester", "Jenjang", "Tingkat", "Rombel", "Peringkat", "Nama Siswa", "NIS",
      ...mapelIds.map((id) => mapelMap.get(id) ?? id), "Rata-rata", "Predikat"],
  ];
  for (const { rombel, rekap } of perRombel) {
    rekap.baris.forEach((b, i) => {
      baris.push([
        tahunAjaran.nama,
        semester.tipe === "GANJIL" ? "Ganjil" : "Genap",
        rombel.tingkat.jenjang.kode, rombel.tingkat.nama, rombel.nama,
        b.rataRata === null ? null : i + 1,
        b.nama, b.nis,
        ...mapelIds.map((id) => angka(b.nilaiPerMapel.get(id))),
        angka(b.rataRata),
        b.rataRata === null ? null : predikat(b.rataRata),
      ]);
    });
  }
  return responsCsv("rekap-nilai.csv", baris);
}
