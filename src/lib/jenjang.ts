export const JENJANG_STANDAR = [
  { kode: "RA", nama: "Raudhatul Athfal", urutan: 1 },
  { kode: "MI", nama: "Madrasah Ibtidaiyah", urutan: 2 },
  { kode: "MTs", nama: "Madrasah Tsanawiyah", urutan: 3 },
  { kode: "MA", nama: "Madrasah Aliyah", urutan: 4 },
  { kode: "MAK", nama: "Madrasah Aliyah Kejuruan", urutan: 5 },
] as const;

export type KodeJenjang = (typeof JENJANG_STANDAR)[number]["kode"];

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
