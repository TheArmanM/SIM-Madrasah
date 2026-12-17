import { cache } from "react";
import type { Role } from "@prisma/client";

/**
 * Batas akses Guru (server-side).
 *
 * Aturan:
 * - ADMIN_MADRASAH & KEPALA_MADRASAH lintas semua rombel/mapel di tenant.
 * - Role staf lain (TATA_USAHA, BENDAHARA, PUSTAKAWAN) tidak dibatasi helper
 *   ini; izin mereka tetap ditentukan requireRole di halaman/action existing.
 * - GURU hanya melihat/mengubah:
 *   * pasangan rombel+mapel yang diampu (PengampuMapel) pada tahun ajaran
 *     aktif dan semester aktif (pengampu tanpa semester = sepanjang tahun);
 *   * rombel wali kelasnya pada tahun ajaran aktif (untuk data siswa,
 *     absensi, dan rapor; nilai rapor tetap hanya mapel ampuan).
 * - Guru yang akunnya belum ditautkan ke data Guru, atau belum punya
 *   pengampu/wali, mendapat scope kosong + pesan hubungi Admin. Scope
 *   kosong tidak pernah berarti "semua data".
 *
 * Bagian murni (buatGuruScope + predikat + fragmen where) tidak mengimpor
 * Prisma agar dapat diuji unit; query database ada di ambilGuruScope.
 */

export const PESAN_GURU_BELUM_DITAUTKAN =
  "Akunmu belum ditautkan ke data Guru di sekolah/madrasah ini, jadi belum ada kelas yang bisa ditampilkan. Hubungi Admin untuk menautkan akunmu ke data Guru.";
export const PESAN_GURU_TANPA_KELAS =
  "Kamu belum tercatat sebagai pengampu mata pelajaran atau wali kelas pada tahun ajaran/semester aktif, jadi belum ada kelas yang bisa ditampilkan. Hubungi Admin untuk mengatur pengampu/wali kelas.";
export const PESAN_GURU_HANYA_WALI =
  "Kamu tercatat sebagai wali kelas, tetapi belum punya mata pelajaran ampuan pada tahun ajaran/semester aktif. Fitur nilai/CBT/LMS per mata pelajaran baru tampil setelah Admin mengatur pengampu.";

export interface PengampuScope {
  guruId: string;
  mataPelajaranId: string;
  rombelId: string;
  namaMapel?: string;
  kodeMapel?: string;
  namaRombel?: string;
  labelRombel?: string;
}

export interface RombelScope {
  id: string;
  nama: string;
  label?: string;
}

export interface GuruScope {
  role: Role;
  /** true = tidak dibatasi rombel/mapel (Admin/Kepala & staf non-Guru). */
  lintas: boolean;
  /** true hanya untuk role GURU. */
  terbatas: boolean;
  guru: { id: string; nama: string } | null;
  guruIds: string[];
  tahunAjaranId: string | null;
  semesterId: string | null;
  pengampu: PengampuScope[];
  rombelWali: RombelScope[];
  rombelAmpuanIds: string[];
  rombelWaliIds: string[];
  /** Union rombel ampuan + rombel wali. */
  rombelIds: string[];
  mapelIds: string[];
  pasangan: ReadonlySet<string>;
  terhubung: boolean;
  punyaPengampu: boolean;
  punyaWali: boolean;
  /** Guru tanpa rombel ampuan maupun wali: semua daftar harus kosong. */
  kosong: boolean;
  pesanKosong: string | null;
}

export function kunciPasangan(rombelId: string, mataPelajaranId: string): string {
  return `${rombelId}::${mataPelajaranId}`;
}

function unik(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

export function buatGuruScope(input: {
  role: Role;
  guru?: { id: string; nama: string } | null;
  guruIds?: string[];
  tahunAjaranId?: string | null;
  semesterId?: string | null;
  pengampu?: PengampuScope[];
  rombelWali?: RombelScope[];
}): GuruScope {
  const terbatas = input.role === "GURU";
  const pengampu = terbatas ? (input.pengampu ?? []) : [];
  const rombelWali = terbatas ? (input.rombelWali ?? []) : [];
  const guru = terbatas ? (input.guru ?? null) : null;
  const guruIds = terbatas ? unik(input.guruIds ?? (guru ? [guru.id] : [])) : [];
  const rombelAmpuanIds = unik(pengampu.map((p) => p.rombelId));
  const rombelWaliIds = unik(rombelWali.map((r) => r.id));
  const rombelIds = unik([...rombelAmpuanIds, ...rombelWaliIds]);
  const mapelIds = unik(pengampu.map((p) => p.mataPelajaranId));
  const terhubung = !terbatas || guruIds.length > 0;
  const punyaPengampu = pengampu.length > 0;
  const punyaWali = rombelWali.length > 0;
  const kosong = terbatas && rombelIds.length === 0;
  const pesanKosong = !terbatas
    ? null
    : !terhubung
      ? PESAN_GURU_BELUM_DITAUTKAN
      : kosong
        ? PESAN_GURU_TANPA_KELAS
        : !punyaPengampu && punyaWali
          ? PESAN_GURU_HANYA_WALI
          : null;
  return {
    role: input.role,
    lintas: !terbatas,
    terbatas,
    guru,
    guruIds,
    tahunAjaranId: input.tahunAjaranId ?? null,
    semesterId: input.semesterId ?? null,
    pengampu,
    rombelWali,
    rombelAmpuanIds,
    rombelWaliIds,
    rombelIds,
    mapelIds,
    pasangan: new Set(pengampu.map((p) => kunciPasangan(p.rombelId, p.mataPelajaranId))),
    terhubung,
    punyaPengampu,
    punyaWali,
    kosong,
    pesanKosong,
  };
}

/** Rombel ampuan atau wali (data siswa, absensi, rapor). */
export function scopeBolehRombel(scope: GuruScope, rombelId: string | null | undefined): boolean {
  if (scope.lintas) return true;
  return Boolean(rombelId && scope.rombelIds.includes(rombelId));
}

/** Rombel wali kelas saja (mis. sikap/catatan wali rapor). */
export function scopeBolehRombelWali(scope: GuruScope, rombelId: string | null | undefined): boolean {
  if (scope.lintas) return true;
  return Boolean(rombelId && scope.rombelWaliIds.includes(rombelId));
}

/** Pasangan rombel+mapel ampuan (nilai, jurnal, CBT, LMS). Wali saja tidak cukup. */
export function scopeBolehPasangan(
  scope: GuruScope,
  rombelId: string | null | undefined,
  mataPelajaranId: string | null | undefined,
): boolean {
  if (scope.lintas) return true;
  if (!rombelId || !mataPelajaranId) return false;
  return scope.pasangan.has(kunciPasangan(rombelId, mataPelajaranId));
}

/** Mapel ampuan di rombel mana pun (bank soal, KKM). */
export function scopeBolehMapel(scope: GuruScope, mataPelajaranId: string | null | undefined): boolean {
  if (scope.lintas) return true;
  return Boolean(mataPelajaranId && scope.mapelIds.includes(mataPelajaranId));
}

/**
 * Mapel yang boleh ditampilkan untuk satu rombel.
 * null = lintas (semua mapel); array kosong = tidak ada mapel ampuan di rombel itu.
 */
export function scopeMapelUntukRombel(scope: GuruScope, rombelId: string): string[] | null {
  if (scope.lintas) return null;
  return unik(
    scope.pengampu.filter((p) => p.rombelId === rombelId).map((p) => p.mataPelajaranId),
  );
}

export function scopeGuruIdUntukPasangan(
  scope: GuruScope,
  rombelId: string,
  mataPelajaranId: string,
): string | null {
  return (
    scope.pengampu.find(
      (p) => p.rombelId === rombelId && p.mataPelajaranId === mataPelajaranId,
    )?.guruId ?? scope.guru?.id ?? null
  );
}

/** Parse nilai select pasangan "rombelId::mataPelajaranId" dari form guru. */
export function parsePasanganForm(
  nilai: string | null | undefined,
): { rombelId: string; mataPelajaranId: string } | null {
  if (!nilai) return null;
  const [rombelId, mataPelajaranId, ...sisa] = nilai.split("::");
  if (!rombelId || !mataPelajaranId || sisa.length > 0) return null;
  return { rombelId, mataPelajaranId };
}

/** Fragmen where Prisma: entitas Rombel. */
export function whereRombelScope(scope: GuruScope): Record<string, unknown> {
  return scope.lintas ? {} : { id: { in: scope.rombelIds } };
}

/** Fragmen where Prisma: entitas ber-rombel ampuan/wali (mis. daftar rombel pilihan). */
export function whereRombelIdScope(scope: GuruScope): Record<string, unknown> {
  return scope.lintas ? {} : { rombelId: { in: scope.rombelIds } };
}

/**
 * Fragmen where Prisma: entitas dengan rombelId + mataPelajaranId
 * (KomponenNilai, Ujian, KelasOnline, JurnalMengajar).
 * Scope guru tanpa pengampu menghasilkan filter yang tidak cocok apa pun.
 */
export function wherePasanganScope(scope: GuruScope): Record<string, unknown> {
  if (scope.lintas) return {};
  if (scope.pengampu.length === 0) return { rombelId: { in: [] as string[] } };
  return {
    OR: scope.pengampu.map((p) => ({
      rombelId: p.rombelId,
      mataPelajaranId: p.mataPelajaranId,
    })),
  };
}

/** Fragmen where Prisma: entitas dengan mataPelajaranId (BankSoal, KkmMapel). */
export function whereMapelScope(scope: GuruScope): Record<string, unknown> {
  return scope.lintas ? {} : { mataPelajaranId: { in: scope.mapelIds } };
}

/**
 * Fragmen where Prisma: Siswa yang ditempatkan di rombel ampuan/wali
 * pada tahun ajaran aktif.
 */
export function whereSiswaScope(scope: GuruScope): Record<string, unknown> {
  if (scope.lintas) return {};
  return {
    penempatanSiswa: {
      some: {
        rombelId: { in: scope.rombelIds },
        ...(scope.tahunAjaranId ? { tahunAjaranId: scope.tahunAjaranId } : {}),
      },
    },
  };
}

export interface BarisRekapScope {
  siswaId: string;
  nama: string;
  nis: string | null;
  nilaiPerMapel: Map<string, number | null>;
  rataRata: number | null;
}

/**
 * Saring rekap nilai ke mapel yang diizinkan lalu hitung ulang rata-rata
 * dan peringkat hanya dari mapel yang tampil (agar rata-rata tidak
 * membocorkan nilai mapel lain). mapelDiizinkan null = lintas, apa adanya.
 */
export function saringRekapMapel<M extends { id: string }>(
  mapelList: M[],
  baris: BarisRekapScope[],
  mapelDiizinkan: string[] | null,
): { mapelList: M[]; baris: BarisRekapScope[] } {
  if (mapelDiizinkan === null) return { mapelList, baris };
  const izin = new Set(mapelDiizinkan);
  const mapelTampil = mapelList.filter((m) => izin.has(m.id));
  const barisTampil = baris.map((b) => {
    const nilaiPerMapel = new Map<string, number | null>();
    for (const m of mapelTampil) nilaiPerMapel.set(m.id, b.nilaiPerMapel.get(m.id) ?? null);
    const terisi = [...nilaiPerMapel.values()].filter((v): v is number => v !== null);
    return {
      ...b,
      nilaiPerMapel,
      rataRata: terisi.length === 0 ? null : terisi.reduce((s, v) => s + v, 0) / terisi.length,
    };
  });
  barisTampil.sort((a, b) => (b.rataRata ?? -1) - (a.rataRata ?? -1));
  return { mapelList: mapelTampil, baris: barisTampil };
}

const ambilGuruScopeTercache = cache(
  async (userId: string, madrasahId: string, role: Role): Promise<GuruScope> => {
    if (role !== "GURU") return buatGuruScope({ role });
    const [{ prisma }, { getSemesterAktif, getTahunAjaranAktif }] = await Promise.all([
      import("@/lib/prisma"),
      import("@/lib/konteks"),
    ]);
    const [tahunAktif, semesterAktif, guruList] = await Promise.all([
      getTahunAjaranAktif(madrasahId),
      getSemesterAktif(madrasahId),
      prisma.guru.findMany({
        where: { madrasahId, userId, deletedAt: null, isAktif: true },
        orderBy: { createdAt: "asc" },
        select: { id: true, nama: true },
      }),
    ]);
    const guruIds = guruList.map((g) => g.id);
    if (guruIds.length === 0 || !tahunAktif) {
      return buatGuruScope({
        role,
        guru: guruList[0] ?? null,
        guruIds,
        tahunAjaranId: tahunAktif?.id ?? null,
        semesterId: semesterAktif?.id ?? null,
      });
    }
    // Semester aktif hanya dipakai bila sejalan dengan tahun ajaran aktif;
    // pengampu tanpa semester berlaku sepanjang tahun ajaran.
    const semesterSejalan =
      semesterAktif && semesterAktif.tahunAjaranId === tahunAktif.id
        ? semesterAktif
        : null;
    const [pengampuRows, rombelWaliRows] = await Promise.all([
      prisma.pengampuMapel.findMany({
        where: {
          madrasahId,
          guruId: { in: guruIds },
          tahunAjaranId: tahunAktif.id,
          OR: [
            { semesterId: null },
            ...(semesterSejalan ? [{ semesterId: semesterSejalan.id }] : []),
          ],
          rombel: { deletedAt: null, tahunAjaranId: tahunAktif.id },
          mataPelajaran: { deletedAt: null },
        },
        orderBy: [{ rombel: { nama: "asc" } }, { mataPelajaran: { nama: "asc" } }],
        include: {
          rombel: { include: { tingkat: { include: { jenjang: true } } } },
          mataPelajaran: true,
        },
      }),
      prisma.rombel.findMany({
        where: {
          madrasahId,
          waliKelasId: { in: guruIds },
          tahunAjaranId: tahunAktif.id,
          deletedAt: null,
        },
        orderBy: { nama: "asc" },
        include: { tingkat: { include: { jenjang: true } } },
      }),
    ]);
    return buatGuruScope({
      role,
      guru: guruList[0] ?? null,
      guruIds,
      tahunAjaranId: tahunAktif.id,
      semesterId: semesterSejalan?.id ?? null,
      pengampu: pengampuRows.map((p) => ({
        guruId: p.guruId,
        mataPelajaranId: p.mataPelajaranId,
        rombelId: p.rombelId,
        namaMapel: p.mataPelajaran.nama,
        kodeMapel: p.mataPelajaran.kode,
        namaRombel: p.rombel.nama,
        labelRombel: `${p.rombel.tingkat.jenjang.kode} · ${p.rombel.tingkat.nama} · ${p.rombel.nama}`,
      })),
      rombelWali: rombelWaliRows.map((r) => ({
        id: r.id,
        nama: r.nama,
        label: `${r.tingkat.jenjang.kode} · ${r.tingkat.nama} · ${r.nama}`,
      })),
    });
  },
);

/** Scope dari session tenant yang sudah divalidasi requireRole/requireTenant. */
export async function ambilGuruScope(session: {
  userId: string;
  madrasahId: string;
  role: Role;
}): Promise<GuruScope> {
  return ambilGuruScopeTercache(session.userId, session.madrasahId, session.role);
}
