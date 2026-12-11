import type { JenisKomponenNilai } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const JENIS_KOMPONEN_LIST: JenisKomponenNilai[] = [
  "TUGAS",
  "ULANGAN",
  "UTS",
  "UAS",
  "PRAKTIK",
  "LAINNYA",
];

export const JENIS_KOMPONEN_LABEL: Record<JenisKomponenNilai, string> = {
  TUGAS: "Tugas",
  ULANGAN: "Ulangan",
  UTS: "UTS",
  UAS: "UAS",
  PRAKTIK: "Praktik",
  LAINNYA: "Lainnya",
};

export const KKM_DEFAULT = 75;

/** Predikat dari nilai akhir 0-100. */
export function predikat(nilai: number): string {
  if (nilai >= 90) return "A";
  if (nilai >= 80) return "B";
  if (nilai >= 70) return "C";
  return "D";
}

export function formatNilai(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined) return "—";
  return nilai.toFixed(1).replace(".", ",");
}

/**
 * Nilai akhir = rata-rata tertimbang bobot komponen.
 * Komponen tanpa nilai siswa tidak ikut dihitung; bobot dinormalisasi
 * dari komponen yang ada nilainya saja.
 */
export function hitungNilaiAkhir(
  items: { nilai: number; bobot: number }[],
): number | null {
  const valid = items.filter((i) => i.bobot > 0);
  if (valid.length === 0) return null;
  const totalBobot = valid.reduce((sum, i) => sum + i.bobot, 0);
  if (totalBobot === 0) return null;
  return valid.reduce((sum, i) => sum + i.nilai * i.bobot, 0) / totalBobot;
}

/** Tahun ajaran & semester aktif tenant (null bila belum diatur). */
export async function konteksAktif(madrasahId: string) {
  const [tahunAjaran, semester] = await Promise.all([
    prisma.tahunAjaran.findFirst({
      where: { madrasahId, isAktif: true, deletedAt: null },
    }),
    prisma.semester.findFirst({
      where: { madrasahId, isAktif: true, deletedAt: null },
      include: { tahunAjaran: true },
    }),
  ]);
  return { tahunAjaran, semester };
}

export interface BarisNilaiMapel {
  mataPelajaranId: string;
  kode: string;
  nama: string;
  nilaiAkhir: number | null;
  kkm: number;
  tuntas: boolean | null;
}

/**
 * Nilai akhir per mata pelajaran untuk satu siswa pada rombel+semester.
 * Mata pelajaran yang ditampilkan adalah yang punya komponen nilai
 * untuk rombel tersebut pada semester tersebut.
 */
export async function nilaiAkhirSiswa(params: {
  madrasahId: string;
  semesterId: string;
  rombelId: string;
  siswaId: string;
}): Promise<BarisNilaiMapel[]> {
  const { madrasahId, semesterId, rombelId, siswaId } = params;
  const [komponen, kkmList] = await Promise.all([
    prisma.komponenNilai.findMany({
      where: { madrasahId, semesterId, rombelId },
      include: {
        mataPelajaran: true,
        nilaiSiswa: { where: { siswaId } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.kkmMapel.findMany({ where: { madrasahId } }),
  ]);
  const kkmMap = new Map(kkmList.map((k) => [k.mataPelajaranId, k.kkm]));

  const perMapel = new Map<string, BarisNilaiMapel & { items: { nilai: number; bobot: number }[] }>();
  for (const k of komponen) {
    let baris = perMapel.get(k.mataPelajaranId);
    if (!baris) {
      baris = {
        mataPelajaranId: k.mataPelajaranId,
        kode: k.mataPelajaran.kode,
        nama: k.mataPelajaran.nama,
        nilaiAkhir: null,
        kkm: kkmMap.get(k.mataPelajaranId) ?? KKM_DEFAULT,
        tuntas: null,
        items: [],
      };
      perMapel.set(k.mataPelajaranId, baris);
    }
    const nilai = k.nilaiSiswa[0];
    if (nilai) baris.items.push({ nilai: nilai.nilai, bobot: k.bobot });
  }

  return [...perMapel.values()]
    .sort((a, b) => a.nama.localeCompare(b.nama))
    .map(({ items, ...baris }) => {
      const nilaiAkhir = hitungNilaiAkhir(items);
      return {
        ...baris,
        nilaiAkhir,
        tuntas: nilaiAkhir === null ? null : nilaiAkhir >= baris.kkm,
      };
    });
}

export interface BarisRekapSiswa {
  siswaId: string;
  nama: string;
  nis: string | null;
  nilaiPerMapel: Map<string, number | null>;
  rataRata: number | null;
}

/** Rekap nilai akhir satu rombel: siswa × mata pelajaran + peringkat. */
export async function rekapNilaiRombel(params: {
  madrasahId: string;
  semesterId: string;
  rombelId: string;
  tahunAjaranId: string;
}): Promise<{
  mapelList: { id: string; kode: string; nama: string }[];
  baris: BarisRekapSiswa[];
}> {
  const { madrasahId, semesterId, rombelId, tahunAjaranId } = params;
  const [penempatan, komponen] = await Promise.all([
    prisma.penempatanSiswa.findMany({
      where: {
        madrasahId,
        rombelId,
        tahunAjaranId,
        siswa: { deletedAt: null, status: "AKTIF" },
      },
      orderBy: { siswa: { nama: "asc" } },
      include: { siswa: true },
    }),
    prisma.komponenNilai.findMany({
      where: { madrasahId, semesterId, rombelId },
      include: { mataPelajaran: true, nilaiSiswa: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const mapelMap = new Map<string, { id: string; kode: string; nama: string }>();
  for (const k of komponen) {
    mapelMap.set(k.mataPelajaranId, {
      id: k.mataPelajaranId,
      kode: k.mataPelajaran.kode,
      nama: k.mataPelajaran.nama,
    });
  }
  const mapelList = [...mapelMap.values()].sort((a, b) =>
    a.nama.localeCompare(b.nama),
  );

  const baris: BarisRekapSiswa[] = penempatan.map((p) => {
    const nilaiPerMapel = new Map<string, number | null>();
    for (const mapel of mapelList) {
      const items = komponen
        .filter((k) => k.mataPelajaranId === mapel.id)
        .flatMap((k) =>
          k.nilaiSiswa
            .filter((n) => n.siswaId === p.siswaId)
            .map((n) => ({ nilai: n.nilai, bobot: k.bobot })),
        );
      nilaiPerMapel.set(mapel.id, hitungNilaiAkhir(items));
    }
    const terisi = [...nilaiPerMapel.values()].filter(
      (v): v is number => v !== null,
    );
    return {
      siswaId: p.siswaId,
      nama: p.siswa.nama,
      nis: p.siswa.nis,
      nilaiPerMapel,
      rataRata:
        terisi.length === 0
          ? null
          : terisi.reduce((s, v) => s + v, 0) / terisi.length,
    };
  });

  // Peringkat: rata-rata tertinggi dulu; yang belum ada nilai di bawah.
  baris.sort((a, b) => (b.rataRata ?? -1) - (a.rataRata ?? -1));
  return { mapelList, baris };
}
