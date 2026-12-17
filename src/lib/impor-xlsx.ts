import { inflateRawSync } from "node:zlib";
import {
  ImporDataError,
  MAKS_BARIS_IMPOR,
  MAKS_KOLOM_IMPOR,
  MAKS_PANJANG_SEL,
  MAKS_UKURAN_BERKAS_IMPOR,
} from "@/lib/impor-data";

/**
 * Parser XLSX minimal tanpa dependency: XLSX adalah ZIP berisi XML.
 * Hanya membaca sheet pertama (sharedStrings + sheet XML) dengan batas
 * ketat agar berkas jahat tidak membebani server:
 * - ukuran berkas, jumlah entri ZIP, dan ukuran hasil dekompresi dibatasi
 *   (anti zip-bomb; inflate dibatasi maxOutputLength),
 * - formula (<f>), tautan eksternal (externalLinks / TargetMode External),
 *   dan makro (vbaProject) ditolak,
 * - DOCTYPE/ENTITY (XXE) ditolak; entitas XML hanya yang standar + numerik,
 * - tidak ada jalur berkas yang ditulis ke disk; entri di luar daftar
 *   putih tidak pernah diekstrak.
 */

const MAKS_ENTRI_ZIP = 256;
const MAKS_UKURAN_ENTRI = 8 * 1024 * 1024;
const MAKS_TOTAL_DEKOMPRESI = 16 * 1024 * 1024;
const MAKS_SHARED_STRINGS = 50_000;

interface EntriZip {
  nama: string;
  metode: number;
  ukuranKompresi: number;
  ukuranAsli: number;
  offsetLokal: number;
}

function bacaEntriZip(bytes: Uint8Array): Map<string, EntriZip> {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (buf.length < 22 || buf.readUInt32LE(0) !== 0x04034b50) {
    throw new ImporDataError("Berkas XLSX tidak valid (bukan arsip ZIP/XLSX).");
  }
  // Cari End of Central Directory dari belakang (komentar maks 64 KiB).
  let eocd = -1;
  const batasBawah = Math.max(0, buf.length - 22 - 0xffff);
  for (let i = buf.length - 22; i >= batasBawah; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50 && i + 22 + buf.readUInt16LE(i + 20) === buf.length) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new ImporDataError("Berkas XLSX tidak valid (struktur ZIP rusak).");

  const jumlahEntri = buf.readUInt16LE(eocd + 10);
  const ukuranDirektori = buf.readUInt32LE(eocd + 12);
  const offsetDirektori = buf.readUInt32LE(eocd + 16);
  if (
    jumlahEntri === 0xffff ||
    ukuranDirektori === 0xffffffff ||
    offsetDirektori === 0xffffffff
  ) {
    throw new ImporDataError("Berkas XLSX format ZIP64 tidak didukung. Simpan ulang sebagai XLSX biasa atau CSV.");
  }
  if (jumlahEntri > MAKS_ENTRI_ZIP) {
    throw new ImporDataError("Berkas XLSX mengandung terlalu banyak bagian.");
  }
  if (offsetDirektori + ukuranDirektori > buf.length) {
    throw new ImporDataError("Berkas XLSX tidak valid (struktur ZIP rusak).");
  }

  const entri = new Map<string, EntriZip>();
  let totalDekompresi = 0;
  let pos = offsetDirektori;
  for (let i = 0; i < jumlahEntri; i++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) {
      throw new ImporDataError("Berkas XLSX tidak valid (struktur ZIP rusak).");
    }
    const flags = buf.readUInt16LE(pos + 8);
    const metode = buf.readUInt16LE(pos + 10);
    const ukuranKompresi = buf.readUInt32LE(pos + 20);
    const ukuranAsli = buf.readUInt32LE(pos + 24);
    const panjangNama = buf.readUInt16LE(pos + 28);
    const panjangExtra = buf.readUInt16LE(pos + 30);
    const panjangKomentar = buf.readUInt16LE(pos + 32);
    const offsetLokal = buf.readUInt32LE(pos + 42);
    const nama = buf.toString("utf8", pos + 46, pos + 46 + panjangNama);

    if (flags & 0x1) {
      throw new ImporDataError("Berkas XLSX terenkripsi/berkata sandi tidak didukung.");
    }
    if (ukuranKompresi === 0xffffffff || ukuranAsli === 0xffffffff || offsetLokal === 0xffffffff) {
      throw new ImporDataError("Berkas XLSX format ZIP64 tidak didukung. Simpan ulang sebagai XLSX biasa atau CSV.");
    }
    if (ukuranAsli > MAKS_UKURAN_ENTRI) {
      throw new ImporDataError("Isi berkas XLSX terlalu besar setelah dibuka.");
    }
    totalDekompresi += ukuranAsli;
    if (totalDekompresi > MAKS_TOTAL_DEKOMPRESI) {
      throw new ImporDataError("Isi berkas XLSX terlalu besar setelah dibuka.");
    }
    if (nama.startsWith("/") || nama.split("/").includes("..")) {
      throw new ImporDataError("Berkas XLSX mengandung jalur tidak aman.");
    }
    if (entri.has(nama)) {
      throw new ImporDataError("Berkas XLSX tidak valid (bagian duplikat).");
    }
    entri.set(nama, { nama, metode, ukuranKompresi, ukuranAsli, offsetLokal });
    pos += 46 + panjangNama + panjangExtra + panjangKomentar;
  }
  return entri;
}

function ekstrakEntri(bytes: Uint8Array, entri: EntriZip): Buffer {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const pos = entri.offsetLokal;
  if (pos + 30 > buf.length || buf.readUInt32LE(pos) !== 0x04034b50) {
    throw new ImporDataError("Berkas XLSX tidak valid (struktur ZIP rusak).");
  }
  const panjangNama = buf.readUInt16LE(pos + 26);
  const panjangExtra = buf.readUInt16LE(pos + 28);
  const mulaiData = pos + 30 + panjangNama + panjangExtra;
  const akhirData = mulaiData + entri.ukuranKompresi;
  if (akhirData > buf.length) {
    throw new ImporDataError("Berkas XLSX tidak valid (struktur ZIP rusak).");
  }
  const terkompresi = buf.subarray(mulaiData, akhirData);
  let hasil: Buffer;
  if (entri.metode === 0) {
    hasil = Buffer.from(terkompresi);
  } else if (entri.metode === 8) {
    try {
      hasil = inflateRawSync(terkompresi, {
        maxOutputLength: Math.min(entri.ukuranAsli, MAKS_UKURAN_ENTRI) + 1,
      });
    } catch {
      throw new ImporDataError("Berkas XLSX tidak valid (dekompresi gagal).");
    }
  } else {
    throw new ImporDataError("Metode kompresi XLSX tidak didukung. Simpan ulang sebagai XLSX biasa atau CSV.");
  }
  if (hasil.length !== entri.ukuranAsli) {
    throw new ImporDataError("Berkas XLSX tidak valid (ukuran isi tidak cocok).");
  }
  return hasil;
}

function xmlAman(isi: Buffer, namaBagian: string): string {
  const teks = isi.toString("utf8");
  if (/<!DOCTYPE|<!ENTITY/i.test(teks)) {
    throw new ImporDataError(`Berkas XLSX mengandung deklarasi XML tidak aman (${namaBagian}).`);
  }
  return teks;
}

function decodeEntitasXml(teks: string): string {
  return teks.replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (utuh, kode: string) => {
    switch (kode) {
      case "lt": return "<";
      case "gt": return ">";
      case "amp": return "&";
      case "quot": return '"';
      case "apos": return "'";
      default: {
        const angka = kode.startsWith("#x")
          ? parseInt(kode.slice(2), 16)
          : parseInt(kode.slice(1), 10);
        return Number.isFinite(angka) && angka >= 0 && angka <= 0x10ffff
          ? String.fromCodePoint(angka)
          : utuh;
      }
    }
  });
}

function atributXml(attrs: string, nama: string): string | null {
  const cocok = attrs.match(new RegExp(`(?:^|\\s)${nama.replace(":", "\\:")}="([^"]*)"`));
  return cocok ? decodeEntitasXml(cocok[1]) : null;
}

/** Gabungkan semua <t> dalam potongan XML (abaikan phonetic <rPh>). */
function teksDariT(potongan: string): string {
  const tanpaPhonetic = potongan.replace(/<rPh[\s\S]*?<\/rPh>/g, "");
  let hasil = "";
  for (const cocok of tanpaPhonetic.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) {
    hasil += decodeEntitasXml(cocok[1]);
  }
  return hasil;
}

function parseSharedStrings(xml: string): string[] {
  const hasil: string[] = [];
  for (const cocok of xml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)) {
    const teks = teksDariT(cocok[1]);
    if (teks.length > MAKS_PANJANG_SEL) {
      throw new ImporDataError(`Ada sel melebihi ${MAKS_PANJANG_SEL} karakter.`);
    }
    hasil.push(teks);
    if (hasil.length > MAKS_SHARED_STRINGS) {
      throw new ImporDataError("Berkas XLSX mengandung terlalu banyak teks.");
    }
  }
  return hasil;
}

function indeksKolom(referensi: string): number | null {
  const cocok = referensi.match(/^([A-Z]+)\d+$/i);
  if (!cocok) return null;
  let indeks = 0;
  for (const huruf of cocok[1].toUpperCase()) {
    indeks = indeks * 26 + (huruf.charCodeAt(0) - 64);
  }
  return indeks - 1;
}

function normalisasiAngkaSel(nilai: string): string {
  if (/^-?\d+\.0+$/.test(nilai)) return nilai.slice(0, nilai.indexOf("."));
  if (/^-?\d+(\.\d+)?[eE][+-]?\d+$/.test(nilai)) {
    const angka = Number(nilai);
    if (Number.isSafeInteger(angka)) return String(angka);
  }
  return nilai;
}

function parseSheet(xml: string, sharedStrings: string[]): string[][] {
  if (/<externalReferences[\s>]/.test(xml)) {
    throw new ImporDataError("Berkas XLSX mengandung referensi eksternal dan ditolak.");
  }
  const barisPerNomor = new Map<number, string[]>();
  let nomorBerikutnya = 1;
  let nomorTerbesar = 0;

  for (const cocokBaris of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b[^>]*\/>/g)) {
    const attrsBaris = cocokBaris[1] ?? "";
    const isiBaris = cocokBaris[2] ?? "";
    const rAttr = atributXml(attrsBaris, "r");
    const nomor = rAttr && /^\d+$/.test(rAttr) ? Number(rAttr) : nomorBerikutnya;
    nomorBerikutnya = nomor + 1;
    if (nomor > MAKS_BARIS_IMPOR + 200) {
      throw new ImporDataError(
        `Jumlah baris melebihi batas ${MAKS_BARIS_IMPOR} baris data per impor.`,
      );
    }
    nomorTerbesar = Math.max(nomorTerbesar, nomor);

    const sel: string[] = [];
    let kolomBerikutnya = 0;
    for (const cocokSel of isiBaris.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cocokSel[1] ?? "";
      const isi = cocokSel[2] ?? "";
      if (/<f[\s>]/.test(isi)) {
        throw new ImporDataError(
          "Berkas XLSX mengandung formula dan ditolak. Salin nilainya sebagai teks/angka (Paste Values) lalu unggah lagi.",
        );
      }
      const referensi = atributXml(attrs, "r");
      const kolom = referensi ? indeksKolom(referensi) ?? kolomBerikutnya : kolomBerikutnya;
      kolomBerikutnya = kolom + 1;
      if (kolom >= MAKS_KOLOM_IMPOR) {
        throw new ImporDataError(`Jumlah kolom melebihi batas ${MAKS_KOLOM_IMPOR}.`);
      }
      const tipe = atributXml(attrs, "t");
      const nilaiV = isi.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      let nilai = "";
      if (tipe === "s") {
        const indeks = nilaiV !== undefined ? Number(nilaiV) : NaN;
        if (!Number.isInteger(indeks) || indeks < 0 || indeks >= sharedStrings.length) {
          throw new ImporDataError("Berkas XLSX tidak valid (referensi teks rusak).");
        }
        nilai = sharedStrings[indeks];
      } else if (tipe === "inlineStr") {
        nilai = teksDariT(isi);
      } else if (tipe === "b") {
        nilai = nilaiV === "1" ? "TRUE" : nilaiV === "0" ? "FALSE" : "";
      } else if (tipe === "e") {
        throw new ImporDataError(
          `Sel ${referensi ?? ""} berisi error Excel (${decodeEntitasXml(nilaiV ?? "")}). Perbaiki lalu unggah lagi.`,
        );
      } else if (tipe === "str" || tipe === "d") {
        nilai = nilaiV !== undefined ? decodeEntitasXml(nilaiV) : "";
      } else if (nilaiV !== undefined) {
        nilai = normalisasiAngkaSel(decodeEntitasXml(nilaiV).trim());
      }
      if (nilai.length > MAKS_PANJANG_SEL) {
        throw new ImporDataError(`Ada sel melebihi ${MAKS_PANJANG_SEL} karakter.`);
      }
      while (sel.length <= kolom) sel.push("");
      sel[kolom] = nilai;
    }
    // Pangkas sel kosong di ujung baris.
    while (sel.length > 0 && sel[sel.length - 1] === "") sel.pop();
    barisPerNomor.set(nomor, sel);
  }

  const hasil: string[][] = [];
  for (let nomor = 1; nomor <= nomorTerbesar; nomor++) {
    hasil.push(barisPerNomor.get(nomor) ?? []);
  }
  while (hasil.length > 0 && hasil[hasil.length - 1].every((s) => s.trim() === "")) {
    hasil.pop();
  }
  return hasil;
}

/**
 * Baca sheet pertama XLSX menjadi tabel string (baris header di baris 1).
 * Melempar ImporDataError dengan pesan siap tampil untuk berkas tidak sah.
 */
export function parseXlsx(bytes: Uint8Array): string[][] {
  if (bytes.length === 0 || bytes.length > MAKS_UKURAN_BERKAS_IMPOR) {
    throw new ImporDataError("Ukuran berkas melebihi batas 2 MB.");
  }
  const entri = bacaEntriZip(bytes);

  for (const nama of entri.keys()) {
    if (nama.startsWith("xl/externalLinks/") || nama === "xl/vbaProject.bin") {
      throw new ImporDataError(
        "Berkas XLSX mengandung tautan eksternal/makro dan ditolak. Simpan sebagai XLSX biasa tanpa tautan luar, atau CSV.",
      );
    }
  }

  const workbookEntri = entri.get("xl/workbook.xml");
  const relsEntri = entri.get("xl/_rels/workbook.xml.rels");
  if (!workbookEntri || !relsEntri) {
    throw new ImporDataError("Berkas XLSX tidak valid (workbook tidak ditemukan).");
  }
  const workbookXml = xmlAman(ekstrakEntri(bytes, workbookEntri), "workbook");
  if (/<externalReferences[\s>]/.test(workbookXml)) {
    throw new ImporDataError("Berkas XLSX mengandung referensi eksternal dan ditolak.");
  }
  const relsXml = xmlAman(ekstrakEntri(bytes, relsEntri), "rels");
  if (/TargetMode="External"/.test(relsXml)) {
    throw new ImporDataError("Berkas XLSX mengandung tautan eksternal dan ditolak.");
  }

  const relTarget = new Map<string, string>();
  for (const cocok of relsXml.matchAll(/<Relationship\b([^>]*?)\/>/g)) {
    const id = atributXml(cocok[1], "Id");
    const target = atributXml(cocok[1], "Target");
    if (id && target) relTarget.set(id, target);
  }

  const sheetPertama = workbookXml.match(/<sheet\b([^>]*?)\/>/);
  if (!sheetPertama) throw new ImporDataError("Berkas XLSX tidak memiliki sheet.");
  const relId = atributXml(sheetPertama[1], "r:id");
  let targetSheet = relId ? relTarget.get(relId) : undefined;
  if (!targetSheet) targetSheet = "worksheets/sheet1.xml";
  if (/^[a-z][a-z0-9+.-]*:/i.test(targetSheet) || targetSheet.split("/").includes("..")) {
    throw new ImporDataError("Berkas XLSX mengandung tautan eksternal dan ditolak.");
  }
  const namaSheet = targetSheet.startsWith("/")
    ? targetSheet.slice(1)
    : targetSheet.startsWith("xl/")
      ? targetSheet
      : `xl/${targetSheet}`;
  const sheetEntri = entri.get(namaSheet);
  if (!sheetEntri) throw new ImporDataError("Berkas XLSX tidak valid (sheet tidak ditemukan).");

  const sharedEntri = entri.get("xl/sharedStrings.xml");
  const sharedStrings = sharedEntri
    ? parseSharedStrings(xmlAman(ekstrakEntri(bytes, sharedEntri), "sharedStrings"))
    : [];

  return parseSheet(xmlAman(ekstrakEntri(bytes, sheetEntri), "sheet"), sharedStrings);
}
