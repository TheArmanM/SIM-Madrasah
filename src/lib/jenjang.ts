export const JENJANG_STANDAR = [
  { kode: "RA", nama: "Raudhatul Athfal", urutan: 1, segmen: "MADRASAH" },
  { kode: "SD", nama: "Sekolah Dasar", urutan: 2, segmen: "UMUM" },
  { kode: "MI", nama: "Madrasah Ibtidaiyah", urutan: 3, segmen: "MADRASAH" },
  { kode: "SMP", nama: "Sekolah Menengah Pertama", urutan: 4, segmen: "UMUM" },
  { kode: "MTs", nama: "Madrasah Tsanawiyah", urutan: 5, segmen: "MADRASAH" },
  { kode: "SMA", nama: "Sekolah Menengah Atas", urutan: 6, segmen: "UMUM" },
  { kode: "SMK", nama: "Sekolah Menengah Kejuruan", urutan: 7, segmen: "UMUM" },
  { kode: "MA", nama: "Madrasah Aliyah", urutan: 8, segmen: "MADRASAH" },
  { kode: "MAK", nama: "Madrasah Aliyah Kejuruan", urutan: 9, segmen: "MADRASAH" },
] as const;

export type KodeJenjang = (typeof JENJANG_STANDAR)[number]["kode"];
export type SegmenJenjang = (typeof JENJANG_STANDAR)[number]["segmen"];

export const JENJANG_UMUM = JENJANG_STANDAR.filter((j) => j.segmen === "UMUM");
export const JENJANG_MADRASAH = JENJANG_STANDAR.filter(
  (j) => j.segmen === "MADRASAH",
);

const KODE_VALID = new Set<string>(JENJANG_STANDAR.map((j) => j.kode));

/** Ambil pilihan jenjang dari form, buang nilai asing/duplikat, urut standar. */
export function parseKodeJenjang(values: FormDataEntryValue[]): KodeJenjang[] {
  const dipilih = new Set(values.map(String).filter((k) => KODE_VALID.has(k)));
  return JENJANG_STANDAR.map((j) => j.kode).filter((k) => dipilih.has(k));
}

export function dataJenjangTenant(madrasahId: string, aktif: readonly string[]) {
  const aktifSet = new Set(aktif);
  return JENJANG_STANDAR.map((j) => ({
    madrasahId,
    kode: j.kode,
    nama: j.nama,
    urutan: j.urutan,
    isAktif: aktifSet.has(j.kode),
  }));
}

/** Tenant disebut madrasah bila jenjang aktifnya memuat jenjang madrasah. */
export function tenantAdalahMadrasah(kodeAktif: readonly string[]): boolean {
  const madrasah = new Set<string>(JENJANG_MADRASAH.map((j) => j.kode));
  return kodeAktif.some((k) => madrasah.has(k));
}
