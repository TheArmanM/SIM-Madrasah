import { normalisasiNomorWhatsApp } from "@/lib/whatsapp";

/**
 * Impor data master (siswa, guru, rombel, mata pelajaran) dari CSV/XLSX.
 *
 * File ini murni (tanpa database) agar parser + validasi dapat diuji unit:
 * - definisi template/kolom per jenis data,
 * - parser CSV (BOM, koma/titik-koma/tab, kutip RFC 4180),
 * - pemetaan header (label Indonesia + alias) ke kunci kolom,
 * - validasi per baris + deteksi duplikat dalam file,
 * - payload pratinjau (JSON terbatas) yang dikirim ulang saat impor dan
 *   SELALU divalidasi ulang di server sebelum disimpan.
 *
 * Parser XLSX ada di src/lib/impor-xlsx.ts (memakai zlib Node).
 * Penyimpanan/upsert ada di src/app/actions/impor-data.ts.
 */

export const MAKS_UKURAN_BERKAS_IMPOR = 2 * 1024 * 1024; // 2 MiB
export const MAKS_BARIS_IMPOR = 1000; // baris data, di luar header
export const MAKS_KOLOM_IMPOR = 50;
export const MAKS_PANJANG_SEL = 1000;
export const MAKS_PANJANG_PAYLOAD = 2_500_000;

export class ImporDataError extends Error {}

export type JenisImpor = "siswa" | "guru" | "rombel" | "mapel";

export const JENIS_IMPOR_LIST: {
  jenis: JenisImpor;
  label: string;
  deskripsi: string;
  pathMaster: string;
}[] = [
  {
    jenis: "siswa",
    label: "Siswa",
    deskripsi:
      "Kunci NIS atau NISN. Rombel (nama rombel tahun ajaran aktif) dan wali murid opsional.",
    pathMaster: "/master/siswa",
  },
  {
    jenis: "guru",
    label: "Guru",
    deskripsi: "Kunci NIP atau email. Nama wajib diisi.",
    pathMaster: "/master/guru",
  },
  {
    jenis: "rombel",
    label: "Rombel",
    deskripsi:
      "Jenjang harus jenjang aktif tenant dan tahun ajaran aktif wajib ada. Tingkat dibuat otomatis bila belum ada.",
    pathMaster: "/master/jenjang",
  },
  {
    jenis: "mapel",
    label: "Mata Pelajaran",
    deskripsi: "Kunci kode mata pelajaran (disimpan huruf besar).",
    pathMaster: "/master/mata-pelajaran",
  },
];

export function isJenisImpor(nilai: string | null | undefined): nilai is JenisImpor {
  return nilai === "siswa" || nilai === "guru" || nilai === "rombel" || nilai === "mapel";
}

export interface KolomTemplate {
  kunci: string;
  /** Teks header pada template CSV. */
  label: string;
  wajib?: boolean;
  contoh: string;
  keterangan: string;
  alias: string[];
}

export const TEMPLATE_IMPOR: Record<JenisImpor, KolomTemplate[]> = {
  siswa: [
    { kunci: "nis", label: "NIS", contoh: "2026001", keterangan: "Wajib NIS atau NISN (salah satu). Kunci pencocokan data lama.", alias: ["nis", "nomor induk", "nomor induk siswa", "no induk"] },
    { kunci: "nisn", label: "NISN", contoh: "0012345678", keterangan: "Wajib NIS atau NISN (salah satu). Hanya angka; awalan 0 dipertahankan bila sel berformat teks.", alias: ["nisn"] },
    { kunci: "nama", label: "Nama", wajib: true, contoh: "Aisyah Putri", keterangan: "Nama lengkap siswa.", alias: ["nama", "nama siswa", "nama lengkap"] },
    { kunci: "jenis_kelamin", label: "Jenis Kelamin", contoh: "P", keterangan: "L/P atau Laki-laki/Perempuan.", alias: ["jenis kelamin", "jk", "gender", "kelamin"] },
    { kunci: "tanggal_lahir", label: "Tanggal Lahir", contoh: "2014-05-17", keterangan: "Format YYYY-MM-DD atau DD/MM/YYYY.", alias: ["tanggal lahir", "tgl lahir", "tempat tanggal lahir"] },
    { kunci: "status", label: "Status", contoh: "AKTIF", keterangan: "AKTIF, CUTI, PINDAH, LULUS, atau KELUAR. Kosong = AKTIF untuk data baru.", alias: ["status", "status siswa"] },
    { kunci: "alamat", label: "Alamat", contoh: "Jl. Merdeka No. 1", keterangan: "Opsional.", alias: ["alamat"] },
    { kunci: "telepon", label: "Telepon", contoh: "081234567890", keterangan: "Opsional.", alias: ["telepon", "no telepon", "nomor telepon", "hp", "no hp"] },
    { kunci: "no_whatsapp", label: "No WhatsApp", contoh: "081234567890", keterangan: "Opsional, nomor seluler Indonesia (08.../62...).", alias: ["no whatsapp", "whatsapp", "wa", "nomor whatsapp", "no wa"] },
    { kunci: "rombel", label: "Rombel", contoh: "7A", keterangan: "Opsional. Nama rombel pada tahun ajaran aktif; impor rombel terlebih dahulu bila belum ada.", alias: ["rombel", "kelas", "nama rombel", "rombongan belajar"] },
    { kunci: "tingkat", label: "Tingkat", contoh: "Kelas 7", keterangan: "Opsional. Isi bila nama rombel sama di beberapa tingkat agar tidak ambigu.", alias: ["tingkat", "nama tingkat"] },
    { kunci: "jenjang", label: "Jenjang", contoh: "MTs", keterangan: "Opsional. Kode jenjang (SD/MI/SMP/MTs/SMA/MA/...) untuk membedakan rombel bernama sama.", alias: ["jenjang", "kode jenjang"] },
    { kunci: "nama_wali", label: "Nama Wali", contoh: "Budi Santoso", keterangan: "Opsional.", alias: ["nama wali", "wali", "nama orang tua", "orang tua"] },
    { kunci: "hubungan_wali", label: "Hubungan Wali", contoh: "Ayah", keterangan: "Opsional: Ayah/Ibu/Wali.", alias: ["hubungan wali", "hubungan", "hubungan dengan siswa"] },
    { kunci: "telepon_wali", label: "Telepon Wali", contoh: "081298765432", keterangan: "Opsional.", alias: ["telepon wali", "no telepon wali", "hp wali"] },
    { kunci: "no_whatsapp_wali", label: "No WhatsApp Wali", contoh: "081298765432", keterangan: "Opsional, nomor seluler Indonesia (08.../62...).", alias: ["no whatsapp wali", "whatsapp wali", "wa wali", "no wa wali", "nomor whatsapp wali"] },
  ],
  guru: [
    { kunci: "nip", label: "NIP", contoh: "198501012010011001", keterangan: "Wajib NIP atau email (salah satu). Kunci pencocokan data lama.", alias: ["nip", "nomor induk pegawai"] },
    { kunci: "email", label: "Email", contoh: "guru@sekolah.sch.id", keterangan: "Wajib NIP atau email (salah satu).", alias: ["email", "surel", "alamat email"] },
    { kunci: "nama", label: "Nama", wajib: true, contoh: "Dewi Lestari, S.Pd.", keterangan: "Nama lengkap guru.", alias: ["nama", "nama guru", "nama lengkap"] },
    { kunci: "jenis_kelamin", label: "Jenis Kelamin", contoh: "P", keterangan: "L/P atau Laki-laki/Perempuan.", alias: ["jenis kelamin", "jk", "gender", "kelamin"] },
    { kunci: "tanggal_lahir", label: "Tanggal Lahir", contoh: "1985-01-01", keterangan: "Format YYYY-MM-DD atau DD/MM/YYYY.", alias: ["tanggal lahir", "tgl lahir"] },
    { kunci: "telepon", label: "Telepon", contoh: "081234567890", keterangan: "Opsional.", alias: ["telepon", "no telepon", "nomor telepon", "hp", "no hp", "whatsapp", "no whatsapp"] },
    { kunci: "alamat", label: "Alamat", contoh: "Jl. Pendidikan No. 2", keterangan: "Opsional.", alias: ["alamat"] },
    { kunci: "status_aktif", label: "Status Aktif", contoh: "Aktif", keterangan: "Aktif/Nonaktif (atau Ya/Tidak). Kosong = Aktif untuk data baru.", alias: ["status aktif", "aktif", "status"] },
  ],
  rombel: [
    { kunci: "jenjang", label: "Jenjang", wajib: true, contoh: "MTs", keterangan: "Kode jenjang aktif tenant (RA/SD/MI/SMP/MTs/SMA/SMK/MA/MAK).", alias: ["jenjang", "kode jenjang"] },
    { kunci: "tingkat", label: "Tingkat", wajib: true, contoh: "Kelas 7", keterangan: "Nama tingkat; dibuat otomatis bila belum ada pada jenjang tersebut.", alias: ["tingkat", "nama tingkat"] },
    { kunci: "rombel", label: "Rombel", wajib: true, contoh: "7A", keterangan: "Nama rombel pada tahun ajaran aktif.", alias: ["rombel", "nama rombel", "kelas", "rombongan belajar"] },
    { kunci: "kapasitas", label: "Kapasitas", contoh: "32", keterangan: "Opsional, bilangan bulat 1–200.", alias: ["kapasitas", "daya tampung", "kuota"] },
  ],
  mapel: [
    { kunci: "kode", label: "Kode", wajib: true, contoh: "MTK", keterangan: "Kode mata pelajaran, disimpan huruf besar. Kunci pencocokan data lama.", alias: ["kode", "kode mapel", "kode mata pelajaran"] },
    { kunci: "nama", label: "Nama", wajib: true, contoh: "Matematika", keterangan: "Nama mata pelajaran.", alias: ["nama", "nama mapel", "mata pelajaran", "nama mata pelajaran"] },
    { kunci: "kelompok", label: "Kelompok", contoh: "Umum", keterangan: "Opsional: Umum/Keagamaan/Muatan Lokal/dll.", alias: ["kelompok", "kategori"] },
  ],
};

/** Baris header template (label kolom) untuk unduhan CSV. */
export function headerTemplate(jenis: JenisImpor): string[] {
  return TEMPLATE_IMPOR[jenis].map((k) => k.label);
}

// ---------------------------------------------------------------------------
// Data ternormalisasi hasil validasi
// ---------------------------------------------------------------------------

export type JenisKelaminImpor = "LAKI_LAKI" | "PEREMPUAN";

export interface SiswaImpor {
  nis: string | null;
  nisn: string | null;
  nama: string;
  jenisKelamin: JenisKelaminImpor | null;
  tanggalLahir: string | null; // ISO YYYY-MM-DD
  status: string | null;
  alamat: string | null;
  telepon: string | null;
  noWhatsApp: string | null;
  rombelId: string | null;
  rombelNama: string | null;
  namaWali: string | null;
  hubunganWali: string | null;
  teleponWali: string | null;
  noWhatsAppWali: string | null;
}

export interface GuruImpor {
  nip: string | null;
  email: string | null;
  nama: string;
  jenisKelamin: JenisKelaminImpor | null;
  tanggalLahir: string | null;
  telepon: string | null;
  alamat: string | null;
  isAktif: boolean | null;
}

export interface RombelImpor {
  jenjangKode: string;
  tingkatNama: string;
  rombelNama: string;
  kapasitas: number | null;
}

export interface MapelImpor {
  kode: string;
  nama: string;
  kelompok: string | null;
}

export type DataImpor = SiswaImpor | GuruImpor | RombelImpor | MapelImpor;

/**
 * Konteks tenant untuk validasi: jenjang/tahun aktif, rombel tahun aktif,
 * dan kunci data lama (untuk label Baru/Perbarui + deteksi konflik kunci).
 * Diisi dari database oleh server action; unit test mengisinya manual.
 */
export interface KonteksValidasiImpor {
  jenjangAktif: string[];
  tahunAktifAda: boolean;
  rombelTahunAktif: { id: string; nama: string; tingkatNama: string; jenjangKode: string }[];
  siswaIdPerNis: Map<string, string>;
  siswaIdPerNisn: Map<string, string>;
  guruIdPerNip: Map<string, string>;
  guruIdPerEmail: Map<string, string>; // kunci email huruf kecil
  emailGuruAmbigu: Set<string>;
  /** Kunci `${jenjang}|${tingkat}|${rombel}` huruf kecil, tahun aktif. */
  rombelAda: Set<string>;
  mapelIdPerKode: Map<string, string>; // kunci kode huruf besar
  kodeMapelAmbigu: Set<string>;
}

export function konteksValidasiKosong(): KonteksValidasiImpor {
  return {
    jenjangAktif: [],
    tahunAktifAda: false,
    rombelTahunAktif: [],
    siswaIdPerNis: new Map(),
    siswaIdPerNisn: new Map(),
    guruIdPerNip: new Map(),
    guruIdPerEmail: new Map(),
    emailGuruAmbigu: new Set(),
    rombelAda: new Set(),
    mapelIdPerKode: new Map(),
    kodeMapelAmbigu: new Set(),
  };
}

export interface BarisImpor<T extends DataImpor = DataImpor> {
  /** Nomor baris pada berkas (header = 1, data pertama = 2). */
  nomor: number;
  ringkasan: string;
  data: T | null;
  errors: string[];
  /** Diisi bila baris valid: data baru atau memperbarui data lama. */
  aksi: "baru" | "perbarui" | null;
}

export interface RekamanMentah {
  nomor: number;
  nilai: Record<string, string>;
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/** Decode byte CSV: UTF-8 (dengan/tanpa BOM) dan UTF-16 LE/BE dari Excel. */
export function decodeCsvBytes(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    // TextDecoder tidak mendukung utf-16be di semua runtime; tukar byte.
    const tukar = new Uint8Array(bytes.length);
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      tukar[i] = bytes[i + 1];
      tukar[i + 1] = bytes[i];
    }
    return new TextDecoder("utf-16le").decode(tukar);
  }
  return new TextDecoder("utf-8").decode(bytes);
}

function deteksiPemisah(barisPertama: string): string {
  let dalamKutip = false;
  const hitung: Record<string, number> = { ";": 0, ",": 0, "\t": 0 };
  for (let i = 0; i < barisPertama.length; i++) {
    const c = barisPertama[i];
    if (c === '"') {
      if (dalamKutip && barisPertama[i + 1] === '"') i++;
      else dalamKutip = !dalamKutip;
    } else if (!dalamKutip && c in hitung) {
      hitung[c]++;
    }
  }
  // Excel Indonesia memakai titik-koma; utamakan pemisah terbanyak.
  let terbaik = ",";
  for (const p of [";", ",", "\t"]) {
    if (hitung[p] > hitung[terbaik]) terbaik = p;
  }
  return terbaik;
}

/**
 * Parser CSV RFC 4180: kutip ganda, kutip di dalam kutip (""), baris baru
 * di dalam sel, CRLF/LF, BOM. Pemisah koma/titik-koma/tab dideteksi dari
 * baris header.
 */
export function parseCsv(teksMentah: string): string[][] {
  const teks = teksMentah.replace(/^\uFEFF/, "");
  if (teks.includes("\0")) {
    throw new ImporDataError("Berkas CSV mengandung karakter tidak valid.");
  }
  const barisPertama = teks.split(/\r\n|\r|\n/, 1)[0] ?? "";
  const pemisah = deteksiPemisah(barisPertama);

  const hasil: string[][] = [];
  let baris: string[] = [];
  let sel = "";
  let dalamKutip = false;
  let selDimulaiKutip = false;

  const akhiriSel = () => {
    if (sel.length > MAKS_PANJANG_SEL) {
      throw new ImporDataError(
        `Ada sel melebihi ${MAKS_PANJANG_SEL} karakter. Periksa berkas lalu coba lagi.`,
      );
    }
    baris.push(sel);
    sel = "";
    selDimulaiKutip = false;
    if (baris.length > MAKS_KOLOM_IMPOR) {
      throw new ImporDataError(`Jumlah kolom melebihi batas ${MAKS_KOLOM_IMPOR}.`);
    }
  };
  const akhiriBaris = () => {
    akhiriSel();
    hasil.push(baris);
    baris = [];
    if (hasil.length > MAKS_BARIS_IMPOR + 200) {
      throw new ImporDataError(
        `Jumlah baris melebihi batas ${MAKS_BARIS_IMPOR} baris data per impor.`,
      );
    }
  };

  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (dalamKutip) {
      if (c === '"') {
        if (teks[i + 1] === '"') {
          sel += '"';
          i++;
        } else {
          dalamKutip = false;
        }
      } else {
        sel += c;
      }
      continue;
    }
    if (c === '"' && sel === "" && !selDimulaiKutip) {
      dalamKutip = true;
      selDimulaiKutip = true;
    } else if (c === pemisah) {
      akhiriSel();
    } else if (c === "\r") {
      if (teks[i + 1] === "\n") i++;
      akhiriBaris();
    } else if (c === "\n") {
      akhiriBaris();
    } else {
      sel += c;
    }
  }
  if (dalamKutip) {
    throw new ImporDataError("Berkas CSV tidak valid: ada tanda kutip yang tidak ditutup.");
  }
  if (sel !== "" || baris.length > 0) akhiriBaris();
  return hasil;
}

// ---------------------------------------------------------------------------
// Pemetaan header -> rekaman mentah
// ---------------------------------------------------------------------------

function normalisasiHeader(teks: string): string {
  return teks.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export interface TabelTerpetakan {
  /** Kunci kolom yang ditemukan, urut sesuai berkas. */
  kolom: string[];
  rekaman: RekamanMentah[];
  peringatan: string[];
}

/**
 * Petakan baris pertama (header) ke kunci kolom template. Kolom asing
 * diabaikan dengan peringatan; kolom wajib yang hilang adalah error berkas.
 */
export function petakanTabel(jenis: JenisImpor, tabel: string[][]): TabelTerpetakan {
  const indeksHeader = tabel.findIndex((b) => b.some((s) => s.trim() !== ""));
  if (indeksHeader === -1) {
    throw new ImporDataError("Berkas kosong. Unduh template lalu isi datanya.");
  }
  const header = tabel[indeksHeader];
  if (header.length > MAKS_KOLOM_IMPOR) {
    throw new ImporDataError(`Jumlah kolom melebihi batas ${MAKS_KOLOM_IMPOR}.`);
  }

  const aliasKeKunci = new Map<string, string>();
  for (const kolom of TEMPLATE_IMPOR[jenis]) {
    aliasKeKunci.set(normalisasiHeader(kolom.kunci), kolom.kunci);
    aliasKeKunci.set(normalisasiHeader(kolom.label), kolom.kunci);
    for (const alias of kolom.alias) {
      aliasKeKunci.set(normalisasiHeader(alias), kolom.kunci);
    }
  }

  const kunciPerKolom: (string | null)[] = [];
  const kolomTerpakai: string[] = [];
  const kolomDiabaikan: string[] = [];
  for (const selHeader of header) {
    const label = selHeader.trim();
    if (!label) {
      kunciPerKolom.push(null);
      continue;
    }
    const kunci = aliasKeKunci.get(normalisasiHeader(label));
    if (!kunci) {
      kunciPerKolom.push(null);
      kolomDiabaikan.push(label);
      continue;
    }
    if (kolomTerpakai.includes(kunci)) {
      throw new ImporDataError(
        `Kolom "${label}" muncul lebih dari sekali. Hapus salah satunya.`,
      );
    }
    kolomTerpakai.push(kunci);
    kunciPerKolom.push(kunci);
  }

  const wajibHilang = TEMPLATE_IMPOR[jenis]
    .filter((k) => k.wajib && !kolomTerpakai.includes(k.kunci))
    .map((k) => k.label);
  if (jenis === "siswa" && !kolomTerpakai.includes("nis") && !kolomTerpakai.includes("nisn")) {
    wajibHilang.push("NIS atau NISN");
  }
  if (jenis === "guru" && !kolomTerpakai.includes("nip") && !kolomTerpakai.includes("email")) {
    wajibHilang.push("NIP atau Email");
  }
  if (wajibHilang.length > 0) {
    throw new ImporDataError(
      `Kolom wajib tidak ditemukan: ${wajibHilang.join(", ")}. Gunakan template yang disediakan.`,
    );
  }

  const rekaman: RekamanMentah[] = [];
  for (let i = indeksHeader + 1; i < tabel.length; i++) {
    const baris = tabel[i];
    if (baris.every((s) => s.trim() === "")) continue;
    const nilai: Record<string, string> = {};
    kunciPerKolom.forEach((kunci, idx) => {
      if (kunci) nilai[kunci] = (baris[idx] ?? "").trim();
    });
    rekaman.push({ nomor: i + 1, nilai });
    if (rekaman.length > MAKS_BARIS_IMPOR) {
      throw new ImporDataError(
        `Jumlah baris data melebihi batas ${MAKS_BARIS_IMPOR} per impor. Bagi berkas menjadi beberapa bagian.`,
      );
    }
  }
  if (rekaman.length === 0) {
    throw new ImporDataError("Tidak ada baris data di bawah header.");
  }

  const peringatan =
    kolomDiabaikan.length > 0
      ? [`Kolom tidak dikenal diabaikan: ${kolomDiabaikan.join(", ")}.`]
      : [];
  return { kolom: kolomTerpakai, rekaman, peringatan };
}

// ---------------------------------------------------------------------------
// Payload pratinjau -> impor (divalidasi ulang di server)
// ---------------------------------------------------------------------------

interface PayloadImpor {
  v: 1;
  jenis: JenisImpor;
  kolom: string[];
  /** [nomorBaris, ...sel sesuai kolom] */
  baris: (string | number)[][];
}

export function buatPayloadImpor(
  jenis: JenisImpor,
  kolom: string[],
  rekaman: RekamanMentah[],
): string {
  const payload: PayloadImpor = {
    v: 1,
    jenis,
    kolom,
    baris: rekaman.map((r) => [r.nomor, ...kolom.map((k) => r.nilai[k] ?? "")]),
  };
  return JSON.stringify(payload);
}

export function bacaPayloadImpor(
  teks: string,
  jenisDiharapkan: JenisImpor,
): { kolom: string[]; rekaman: RekamanMentah[] } {
  if (!teks || teks.length > MAKS_PANJANG_PAYLOAD) {
    throw new ImporDataError("Data pratinjau tidak valid. Unggah ulang berkasnya.");
  }
  let payload: PayloadImpor;
  try {
    payload = JSON.parse(teks) as PayloadImpor;
  } catch {
    throw new ImporDataError("Data pratinjau tidak valid. Unggah ulang berkasnya.");
  }
  const kunciSah = new Set(TEMPLATE_IMPOR[jenisDiharapkan].map((k) => k.kunci));
  if (
    payload.v !== 1 ||
    payload.jenis !== jenisDiharapkan ||
    !Array.isArray(payload.kolom) ||
    payload.kolom.length === 0 ||
    payload.kolom.length > MAKS_KOLOM_IMPOR ||
    payload.kolom.some((k) => typeof k !== "string" || !kunciSah.has(k)) ||
    new Set(payload.kolom).size !== payload.kolom.length ||
    !Array.isArray(payload.baris) ||
    payload.baris.length === 0 ||
    payload.baris.length > MAKS_BARIS_IMPOR
  ) {
    throw new ImporDataError("Data pratinjau tidak valid. Unggah ulang berkasnya.");
  }
  const rekaman: RekamanMentah[] = payload.baris.map((baris) => {
    if (!Array.isArray(baris) || baris.length !== payload.kolom.length + 1) {
      throw new ImporDataError("Data pratinjau tidak valid. Unggah ulang berkasnya.");
    }
    const nomor = baris[0];
    if (typeof nomor !== "number" || !Number.isInteger(nomor) || nomor < 2) {
      throw new ImporDataError("Data pratinjau tidak valid. Unggah ulang berkasnya.");
    }
    const nilai: Record<string, string> = {};
    payload.kolom.forEach((kunci, idx) => {
      const sel = baris[idx + 1];
      if (typeof sel !== "string" || sel.length > MAKS_PANJANG_SEL) {
        throw new ImporDataError("Data pratinjau tidak valid. Unggah ulang berkasnya.");
      }
      nilai[kunci] = sel.trim();
    });
    return { nomor, nilai };
  });
  return { kolom: payload.kolom, rekaman };
}

// ---------------------------------------------------------------------------
// Validasi per baris
// ---------------------------------------------------------------------------

function bersih(nilai: string | undefined): string {
  return (nilai ?? "").trim().replace(/\s+/g, " ");
}

function opsional(nilai: string | undefined): string | null {
  const v = bersih(nilai);
  return v === "" ? null : v;
}

/** Kunci identitas: buang spasi, perbaiki angka Excel (123.0 / 1,23E+9). */
export function normalisasiKunciId(nilai: string | undefined): string | null {
  let v = (nilai ?? "").trim().replace(/\s+/g, "");
  if (!v) return null;
  if (/^\d+\.0+$/.test(v)) v = v.slice(0, v.indexOf("."));
  if (/^\d+(\.\d+)?[eE]\+?\d+$/.test(v)) {
    const angka = Number(v);
    if (Number.isSafeInteger(angka)) v = String(angka);
  }
  return v;
}

export function parseJenisKelamin(
  nilai: string | undefined,
): JenisKelaminImpor | null | "tidak-valid" {
  const v = bersih(nilai).toLowerCase();
  if (!v) return null;
  if (["l", "laki-laki", "laki laki", "laki", "pria", "male", "m", "laki_laki"].includes(v)) {
    return "LAKI_LAKI";
  }
  if (["p", "perempuan", "wanita", "female", "f"].includes(v)) return "PEREMPUAN";
  return "tidak-valid";
}

/**
 * Tanggal lahir: YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, atau
 * nomor seri tanggal Excel. Mengembalikan ISO YYYY-MM-DD.
 */
export function parseTanggalImpor(
  nilai: string | undefined,
): string | null | "tidak-valid" {
  const v = bersih(nilai);
  if (!v) return null;

  let tahun: number, bulan: number, hari: number;
  const iso = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/);
  const lokal = v.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (iso) {
    tahun = Number(iso[1]); bulan = Number(iso[2]); hari = Number(iso[3]);
  } else if (lokal) {
    hari = Number(lokal[1]); bulan = Number(lokal[2]); tahun = Number(lokal[3]);
  } else if (/^\d+(\.0+)?$/.test(v)) {
    // Nomor seri Excel: hari sejak 1899-12-30 (mengompensasi bug 1900).
    const seri = Number(v);
    if (seri < 10000 || seri > 80000) return "tidak-valid";
    const tanggal = new Date(Date.UTC(1899, 11, 30) + seri * 86_400_000);
    tahun = tanggal.getUTCFullYear();
    bulan = tanggal.getUTCMonth() + 1;
    hari = tanggal.getUTCDate();
  } else {
    return "tidak-valid";
  }

  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (
    tanggal.getUTCFullYear() !== tahun ||
    tanggal.getUTCMonth() !== bulan - 1 ||
    tanggal.getUTCDate() !== hari ||
    tahun < 1900 ||
    tanggal.getTime() > Date.now()
  ) {
    return "tidak-valid";
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${tahun}-${pad(bulan)}-${pad(hari)}`;
}

const STATUS_SISWA = ["AKTIF", "CUTI", "PINDAH", "LULUS", "KELUAR"];

function parseStatusSiswa(nilai: string | undefined): string | null | "tidak-valid" {
  const v = bersih(nilai).toUpperCase();
  if (!v) return null;
  return STATUS_SISWA.includes(v) ? v : "tidak-valid";
}

function parseStatusAktif(nilai: string | undefined): boolean | null | "tidak-valid" {
  const v = bersih(nilai).toLowerCase();
  if (!v) return null;
  if (["aktif", "ya", "true", "1", "y"].includes(v)) return true;
  if (["nonaktif", "non-aktif", "tidak", "false", "0", "n"].includes(v)) return false;
  return "tidak-valid";
}

function emailValid(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

function teleponValid(telepon: string): boolean {
  const digit = telepon.replace(/\D/g, "");
  return /^[+\d][\d\s().-]*$/.test(telepon) && digit.length >= 8 && digit.length <= 16;
}

interface HasilKolomUmum {
  nama: string;
  jenisKelamin: JenisKelaminImpor | null;
  tanggalLahir: string | null;
}

function validasiUmum(
  nilai: Record<string, string>,
  errors: string[],
): HasilKolomUmum {
  const nama = bersih(nilai.nama);
  if (!nama) errors.push("Nama wajib diisi.");
  if (nama.length > 150) errors.push("Nama melebihi 150 karakter.");

  const jk = parseJenisKelamin(nilai.jenis_kelamin);
  if (jk === "tidak-valid") {
    errors.push(`Jenis kelamin "${bersih(nilai.jenis_kelamin)}" tidak dikenal (isi L/P).`);
  }
  const tanggal = parseTanggalImpor(nilai.tanggal_lahir);
  if (tanggal === "tidak-valid") {
    errors.push(
      `Tanggal lahir "${bersih(nilai.tanggal_lahir)}" tidak valid (gunakan YYYY-MM-DD atau DD/MM/YYYY).`,
    );
  }
  return {
    nama,
    jenisKelamin: jk === "tidak-valid" ? null : jk,
    tanggalLahir: tanggal === "tidak-valid" ? null : tanggal,
  };
}

function validasiTeleponWa(
  nilai: Record<string, string>,
  errors: string[],
  kunciTelepon: string,
  labelTelepon: string,
  kunciWa: string | null,
  labelWa: string,
): { telepon: string | null; noWhatsApp: string | null } {
  const telepon = opsional(nilai[kunciTelepon]);
  if (telepon && !teleponValid(telepon)) {
    errors.push(`${labelTelepon} "${telepon}" tidak valid.`);
  }
  let noWhatsApp: string | null = null;
  if (kunciWa) {
    const mentah = opsional(nilai[kunciWa]);
    if (mentah) {
      noWhatsApp = normalisasiNomorWhatsApp(mentah);
      if (!noWhatsApp) {
        errors.push(`${labelWa} "${mentah}" tidak valid (gunakan format 08... atau 62...).`);
      }
    }
  }
  return { telepon, noWhatsApp };
}

/** Tandai duplikat kunci di dalam berkas; kemunculan pertama tetap valid. */
function penandaDuplikat() {
  const terlihat = new Map<string, number>();
  return (kunci: string, label: string, nomor: number, errors: string[]) => {
    const pertama = terlihat.get(kunci);
    if (pertama !== undefined) {
      errors.push(`${label} duplikat dengan baris ${pertama} di berkas ini.`);
    } else {
      terlihat.set(kunci, nomor);
    }
  };
}

function validasiSiswa(
  rekaman: RekamanMentah[],
  konteks: KonteksValidasiImpor,
): BarisImpor<SiswaImpor>[] {
  const tandaiNis = penandaDuplikat();
  const tandaiNisn = penandaDuplikat();
  return rekaman.map(({ nomor, nilai }) => {
    const errors: string[] = [];
    const umum = validasiUmum(nilai, errors);
    const nis = normalisasiKunciId(nilai.nis);
    const nisn = normalisasiKunciId(nilai.nisn);
    if (!nis && !nisn) errors.push("NIS atau NISN wajib diisi salah satu.");
    if (nisn && !/^\d+$/.test(nisn)) errors.push(`NISN "${nisn}" harus hanya angka.`);
    if (nis) tandaiNis(nis, `NIS ${nis}`, nomor, errors);
    if (nisn) tandaiNisn(nisn, `NISN ${nisn}`, nomor, errors);

    const status = parseStatusSiswa(nilai.status);
    if (status === "tidak-valid") {
      errors.push(`Status "${bersih(nilai.status)}" tidak dikenal (${STATUS_SISWA.join("/")}).`);
    }
    const kontak = validasiTeleponWa(nilai, errors, "telepon", "Telepon", "no_whatsapp", "No WhatsApp");
    const kontakWali = validasiTeleponWa(
      nilai, errors, "telepon_wali", "Telepon wali", "no_whatsapp_wali", "No WhatsApp wali",
    );

    // Rombel opsional: cocokkan nama rombel tahun ajaran aktif.
    const rombelNama = opsional(nilai.rombel);
    const tingkatNama = opsional(nilai.tingkat);
    const jenjangKode = opsional(nilai.jenjang);
    let rombelId: string | null = null;
    if (rombelNama) {
      if (!konteks.tahunAktifAda) {
        errors.push("Tahun ajaran aktif belum ada, rombel tidak dapat ditempatkan.");
      } else {
        const cocok = konteks.rombelTahunAktif.filter(
          (r) =>
            r.nama.toLowerCase() === rombelNama.toLowerCase() &&
            (!tingkatNama || r.tingkatNama.toLowerCase() === tingkatNama.toLowerCase()) &&
            (!jenjangKode || r.jenjangKode.toLowerCase() === jenjangKode.toLowerCase()),
        );
        if (cocok.length === 0) {
          errors.push(
            `Rombel "${rombelNama}" tidak ditemukan pada tahun ajaran aktif. Impor rombel terlebih dahulu atau periksa namanya.`,
          );
        } else if (cocok.length > 1) {
          errors.push(
            `Rombel "${rombelNama}" ambigu (ada di ${cocok.map((r) => `${r.jenjangKode} ${r.tingkatNama}`).join(", ")}). Isi kolom Tingkat/Jenjang.`,
          );
        } else {
          rombelId = cocok[0].id;
        }
      }
    }

    const idDariNis = nis ? konteks.siswaIdPerNis.get(nis) : undefined;
    const idDariNisn = nisn ? konteks.siswaIdPerNisn.get(nisn) : undefined;
    if (idDariNis && idDariNisn && idDariNis !== idDariNisn) {
      errors.push("NIS dan NISN menunjuk dua siswa berbeda yang sudah ada. Periksa datanya.");
    }

    const ringkasan = `${umum.nama || "(tanpa nama)"} (${nis ?? nisn ?? "tanpa NIS/NISN"})`;
    if (errors.length > 0) return { nomor, ringkasan, data: null, errors, aksi: null };
    return {
      nomor,
      ringkasan,
      errors,
      aksi: idDariNis || idDariNisn ? "perbarui" : "baru",
      data: {
        nis,
        nisn,
        nama: umum.nama,
        jenisKelamin: umum.jenisKelamin,
        tanggalLahir: umum.tanggalLahir,
        status: status === "tidak-valid" ? null : status,
        alamat: opsional(nilai.alamat),
        telepon: kontak.telepon,
        noWhatsApp: kontak.noWhatsApp,
        rombelId,
        rombelNama,
        namaWali: opsional(nilai.nama_wali),
        hubunganWali: opsional(nilai.hubungan_wali),
        teleponWali: kontakWali.telepon,
        noWhatsAppWali: kontakWali.noWhatsApp,
      },
    };
  });
}

function validasiGuru(
  rekaman: RekamanMentah[],
  konteks: KonteksValidasiImpor,
): BarisImpor<GuruImpor>[] {
  const tandaiNip = penandaDuplikat();
  const tandaiEmail = penandaDuplikat();
  return rekaman.map(({ nomor, nilai }) => {
    const errors: string[] = [];
    const umum = validasiUmum(nilai, errors);
    const nip = normalisasiKunciId(nilai.nip);
    const emailMentah = opsional(nilai.email);
    const email = emailMentah ? emailMentah.toLowerCase() : null;
    if (!nip && !email) errors.push("NIP atau email wajib diisi salah satu.");
    if (email && !emailValid(email)) errors.push(`Email "${emailMentah}" tidak valid.`);
    if (nip) tandaiNip(nip, `NIP ${nip}`, nomor, errors);
    if (email) tandaiEmail(email, `Email ${email}`, nomor, errors);

    const kontak = validasiTeleponWa(nilai, errors, "telepon", "Telepon", null, "");
    const statusAktif = parseStatusAktif(nilai.status_aktif);
    if (statusAktif === "tidak-valid") {
      errors.push(`Status aktif "${bersih(nilai.status_aktif)}" tidak dikenal (Aktif/Nonaktif).`);
    }

    const idDariNip = nip ? konteks.guruIdPerNip.get(nip) : undefined;
    const idDariEmail = email ? konteks.guruIdPerEmail.get(email) : undefined;
    if (email && konteks.emailGuruAmbigu.has(email)) {
      errors.push(`Email ${email} dipakai lebih dari satu guru yang sudah ada. Gunakan NIP sebagai kunci.`);
    }
    if (idDariNip && idDariEmail && idDariNip !== idDariEmail) {
      errors.push("NIP dan email menunjuk dua guru berbeda yang sudah ada. Periksa datanya.");
    }

    const ringkasan = `${umum.nama || "(tanpa nama)"} (${nip ?? email ?? "tanpa NIP/email"})`;
    if (errors.length > 0) return { nomor, ringkasan, data: null, errors, aksi: null };
    return {
      nomor,
      ringkasan,
      errors,
      aksi: idDariNip || idDariEmail ? "perbarui" : "baru",
      data: {
        nip,
        email,
        nama: umum.nama,
        jenisKelamin: umum.jenisKelamin,
        tanggalLahir: umum.tanggalLahir,
        telepon: kontak.telepon,
        alamat: opsional(nilai.alamat),
        isAktif: statusAktif === "tidak-valid" ? null : statusAktif,
      },
    };
  });
}

function validasiRombel(
  rekaman: RekamanMentah[],
  konteks: KonteksValidasiImpor,
): BarisImpor<RombelImpor>[] {
  if (!konteks.tahunAktifAda) {
    throw new ImporDataError(
      "Tahun ajaran aktif belum ada. Buat dan aktifkan tahun ajaran terlebih dahulu, lalu impor rombel.",
    );
  }
  const tandai = penandaDuplikat();
  return rekaman.map(({ nomor, nilai }) => {
    const errors: string[] = [];
    const jenjangMentah = bersih(nilai.jenjang);
    const jenjangKode =
      konteks.jenjangAktif.find((k) => k.toLowerCase() === jenjangMentah.toLowerCase()) ?? null;
    if (!jenjangMentah) {
      errors.push("Jenjang wajib diisi.");
    } else if (!jenjangKode) {
      errors.push(
        `Jenjang "${jenjangMentah}" bukan jenjang aktif tenant ini (aktif: ${konteks.jenjangAktif.join(", ") || "belum ada"}).`,
      );
    }
    const tingkatNama = bersih(nilai.tingkat);
    if (!tingkatNama) errors.push("Tingkat wajib diisi.");
    const rombelNama = bersih(nilai.rombel);
    if (!rombelNama) errors.push("Nama rombel wajib diisi.");

    let kapasitas: number | null = null;
    const kapasitasMentah = bersih(nilai.kapasitas);
    if (kapasitasMentah) {
      const angka = Number(kapasitasMentah.replace(/\.0+$/, ""));
      if (!Number.isInteger(angka) || angka < 1 || angka > 200) {
        errors.push(`Kapasitas "${kapasitasMentah}" harus bilangan bulat 1–200.`);
      } else {
        kapasitas = angka;
      }
    }

    const kunci = `${(jenjangKode ?? jenjangMentah).toLowerCase()}|${tingkatNama.toLowerCase()}|${rombelNama.toLowerCase()}`;
    if (jenjangMentah && tingkatNama && rombelNama) {
      tandai(kunci, `Rombel ${rombelNama}`, nomor, errors);
    }

    const ringkasan = `${jenjangKode ?? jenjangMentah ?? "?"} ${tingkatNama || "?"} — ${rombelNama || "(tanpa nama)"}`;
    if (errors.length > 0 || !jenjangKode) {
      return { nomor, ringkasan, data: null, errors, aksi: null };
    }
    return {
      nomor,
      ringkasan,
      errors,
      aksi: konteks.rombelAda.has(kunci) ? "perbarui" : "baru",
      data: { jenjangKode, tingkatNama, rombelNama, kapasitas },
    };
  });
}

function validasiMapel(
  rekaman: RekamanMentah[],
  konteks: KonteksValidasiImpor,
): BarisImpor<MapelImpor>[] {
  const tandai = penandaDuplikat();
  return rekaman.map(({ nomor, nilai }) => {
    const errors: string[] = [];
    const kode = bersih(nilai.kode).toUpperCase().replace(/\s+/g, "");
    const nama = bersih(nilai.nama);
    if (!kode) errors.push("Kode wajib diisi.");
    else if (!/^[A-Z0-9][A-Z0-9._-]{0,19}$/.test(kode)) {
      errors.push(`Kode "${bersih(nilai.kode)}" tidak valid (huruf/angka, maks 20 karakter).`);
    }
    if (!nama) errors.push("Nama mata pelajaran wajib diisi.");
    if (nama.length > 150) errors.push("Nama melebihi 150 karakter.");
    if (kode) tandai(kode, `Kode ${kode}`, nomor, errors);
    if (kode && konteks.kodeMapelAmbigu.has(kode)) {
      errors.push(`Kode ${kode} dipakai lebih dari satu mata pelajaran yang sudah ada (beda huruf besar/kecil). Rapikan data lama terlebih dahulu.`);
    }

    const ringkasan = `${kode || "(tanpa kode)"} — ${nama || "(tanpa nama)"}`;
    if (errors.length > 0) return { nomor, ringkasan, data: null, errors, aksi: null };
    return {
      nomor,
      ringkasan,
      errors,
      aksi: konteks.mapelIdPerKode.has(kode) ? "perbarui" : "baru",
      data: { kode, nama, kelompok: opsional(nilai.kelompok) },
    };
  });
}

/** Validasi semua baris sesuai jenis. Baris error tidak menghentikan baris lain. */
export function validasiImpor(
  jenis: JenisImpor,
  rekaman: RekamanMentah[],
  konteks: KonteksValidasiImpor,
): BarisImpor[] {
  switch (jenis) {
    case "siswa":
      return validasiSiswa(rekaman, konteks);
    case "guru":
      return validasiGuru(rekaman, konteks);
    case "rombel":
      return validasiRombel(rekaman, konteks);
    case "mapel":
      return validasiMapel(rekaman, konteks);
  }
}
