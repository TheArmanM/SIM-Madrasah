import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import {
  bacaPayloadImpor,
  buatPayloadImpor,
  decodeCsvBytes,
  headerTemplate,
  ImporDataError,
  konteksValidasiKosong,
  parseCsv,
  parseTanggalImpor,
  petakanTabel,
  validasiImpor,
  type KonteksValidasiImpor,
} from "../src/lib/impor-data";
import { parseXlsx } from "../src/lib/impor-xlsx";

// --- Pembantu: bangun XLSX (ZIP) minimal untuk pengujian parser ---

const CRC_TABLE = (() => {
  const tabel = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabel[n] = c;
  }
  return tabel;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buatZip(bagian: { nama: string; isi: string; kompres?: boolean }[]): Buffer {
  const lokal: Buffer[] = [];
  const sentral: Buffer[] = [];
  let offset = 0;
  for (const b of bagian) {
    const nama = Buffer.from(b.nama, "utf8");
    const asli = Buffer.from(b.isi, "utf8");
    const metode = b.kompres ? 8 : 0;
    const data = b.kompres ? deflateRawSync(asli) : asli;
    const crc = crc32(asli);

    const headerLokal = Buffer.alloc(30);
    headerLokal.writeUInt32LE(0x04034b50, 0);
    headerLokal.writeUInt16LE(20, 4);
    headerLokal.writeUInt16LE(metode, 8);
    headerLokal.writeUInt32LE(crc, 14);
    headerLokal.writeUInt32LE(data.length, 18);
    headerLokal.writeUInt32LE(asli.length, 22);
    headerLokal.writeUInt16LE(nama.length, 26);
    lokal.push(headerLokal, nama, data);

    const headerSentral = Buffer.alloc(46);
    headerSentral.writeUInt32LE(0x02014b50, 0);
    headerSentral.writeUInt16LE(20, 4);
    headerSentral.writeUInt16LE(20, 6);
    headerSentral.writeUInt16LE(metode, 10);
    headerSentral.writeUInt32LE(crc, 16);
    headerSentral.writeUInt32LE(data.length, 20);
    headerSentral.writeUInt32LE(asli.length, 24);
    headerSentral.writeUInt16LE(nama.length, 28);
    headerSentral.writeUInt32LE(offset, 42);
    sentral.push(headerSentral, nama);

    offset += headerLokal.length + nama.length + data.length;
  }
  const direktori = Buffer.concat(sentral);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(bagian.length, 8);
  eocd.writeUInt16LE(bagian.length, 10);
  eocd.writeUInt32LE(direktori.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...lokal, direktori, eocd]);
}

function buatXlsx(sheetXml: string, sharedStrings?: string, tambahan: { nama: string; isi: string }[] = []): Buffer {
  return buatZip([
    {
      nama: "xl/workbook.xml",
      isi: `<?xml version="1.0"?><workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      kompres: true,
    },
    {
      nama: "xl/_rels/workbook.xml.rels",
      isi: `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    },
    ...(sharedStrings
      ? [{ nama: "xl/sharedStrings.xml", isi: sharedStrings, kompres: true }]
      : []),
    { nama: "xl/worksheets/sheet1.xml", isi: sheetXml, kompres: true },
    ...tambahan,
  ]);
}

// --- CSV ---

test("CSV titik-koma + BOM + kutip berisi pemisah dan baris baru", () => {
  const csv =
    "\uFEFFNIS;Nama;Alamat\r\n" +
    '001;"Aisyah; Putri";"Jl. Merdeka\nNo. 1"\r\n' +
    '002;"Budi ""Bungsu""";Jl. Kenanga\r\n';
  assert.deepEqual(parseCsv(csv), [
    ["NIS", "Nama", "Alamat"],
    ["001", "Aisyah; Putri", "Jl. Merdeka\nNo. 1"],
    ["002", 'Budi "Bungsu"', "Jl. Kenanga"],
  ]);
});

test("CSV koma dan decode UTF-16 dari Excel", () => {
  assert.deepEqual(parseCsv("NIS,Nama\n1,Aisyah\n"), [
    ["NIS", "Nama"],
    ["1", "Aisyah"],
  ]);
  const utf16 = Buffer.concat([
    Buffer.from([0xff, 0xfe]),
    Buffer.from("NIS;Nama\r\n1;Aisyah", "utf16le"),
  ]);
  assert.deepEqual(parseCsv(decodeCsvBytes(utf16)), [
    ["NIS", "Nama"],
    ["1", "Aisyah"],
  ]);
});

test("CSV kutip tidak ditutup ditolak", () => {
  assert.throws(() => parseCsv('NIS;Nama\n1;"Aisyah'), ImporDataError);
});

// --- XLSX ---

test("XLSX sharedStrings + inlineStr + angka + boolean terbaca", () => {
  const shared =
    `<?xml version="1.0"?><sst count="4" uniqueCount="4">` +
    `<si><t>NIS</t></si><si><t>Nama</t></si><si><t>Aisyah &amp; Putri</t></si>` +
    `<si><r><t>Budi</t></r><r><t> Santoso</t></r></si></sst>`;
  const sheet =
    `<?xml version="1.0"?><worksheet><sheetData>` +
    `<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>Kapasitas</t></is></c><c r="D1" t="inlineStr"><is><t>Aktif</t></is></c></row>` +
    `<row r="2"><c r="A2"><v>2026001</v></c><c r="B2" t="s"><v>2</v></c><c r="C2"><v>32.0</v></c><c r="D2" t="b"><v>1</v></c></row>` +
    `<row r="3"><c r="A3"><v>1.23456789E+9</v></c><c r="B3" t="s"><v>3</v></c></row>` +
    `</sheetData></worksheet>`;
  assert.deepEqual(parseXlsx(buatXlsx(sheet, shared)), [
    ["NIS", "Nama", "Kapasitas", "Aktif"],
    ["2026001", "Aisyah & Putri", "32", "TRUE"],
    ["1234567890", "Budi Santoso"],
  ]);
});

test("XLSX formula, tautan eksternal, dan makro ditolak", () => {
  const sheetFormula =
    `<worksheet><sheetData><row r="1"><c r="A1"><f>SUM(B1:B2)</f><v>3</v></c></row></sheetData></worksheet>`;
  assert.throws(() => parseXlsx(buatXlsx(sheetFormula)), /formula/);

  const sheetBiasa = `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>NIS</t></is></c></row></sheetData></worksheet>`;
  assert.throws(
    () =>
      parseXlsx(
        buatXlsx(sheetBiasa, undefined, [
          { nama: "xl/externalLinks/externalLink1.xml", isi: "<externalLink/>" },
        ]),
      ),
    /eksternal|makro/,
  );
  assert.throws(
    () => parseXlsx(buatXlsx(sheetBiasa, undefined, [{ nama: "xl/vbaProject.bin", isi: "x" }])),
    /eksternal|makro/,
  );
  assert.throws(() => parseXlsx(Buffer.from("bukan zip")), ImporDataError);
});

// --- Pemetaan header & template ---

test("template header dapat dipetakan kembali; kolom asing diperingatkan", () => {
  const tabel = [headerTemplate("siswa"), ["1", "", "Aisyah"]];
  const { kolom, rekaman } = petakanTabel("siswa", tabel);
  assert.ok(kolom.includes("nis") && kolom.includes("nama"));
  assert.equal(rekaman[0].nomor, 2);
  assert.equal(rekaman[0].nilai.nama, "Aisyah");

  const denganAsing = petakanTabel("mapel", [
    ["Kode", "Nama Mapel", "Kolom Aneh"],
    ["MTK", "Matematika", "x"],
  ]);
  assert.match(denganAsing.peringatan[0], /Kolom Aneh/);
  assert.equal(denganAsing.rekaman[0].nilai.nama, "Matematika");
});

test("kolom wajib hilang adalah error berkas", () => {
  assert.throws(() => petakanTabel("siswa", [["Nama"], ["Aisyah"]]), /NIS atau NISN/);
  assert.throws(() => petakanTabel("rombel", [["Jenjang", "Rombel"], ["MTs", "7A"]]), /Tingkat/);
  assert.throws(() => petakanTabel("guru", [["Nama"], ["Dewi"]]), /NIP atau Email/);
});

// --- Validasi siswa ---

function konteksSiswa(): KonteksValidasiImpor {
  const konteks = konteksValidasiKosong();
  konteks.jenjangAktif = ["MTs"];
  konteks.tahunAktifAda = true;
  konteks.rombelTahunAktif = [
    { id: "r1", nama: "7A", tingkatNama: "Kelas 7", jenjangKode: "MTs" },
    { id: "r2", nama: "1A", tingkatNama: "Kelas 7", jenjangKode: "MTs" },
    { id: "r3", nama: "1A", tingkatNama: "Kelas 8", jenjangKode: "MTs" },
  ];
  konteks.siswaIdPerNis.set("100", "siswa-lama");
  return konteks;
}

test("siswa valid: normalisasi JK/tanggal/WA, rombel teresolusi, label perbarui", () => {
  const { rekaman } = petakanTabel("siswa", [
    ["NIS", "Nama", "Jenis Kelamin", "Tanggal Lahir", "Status", "Rombel", "Nama Wali", "No WhatsApp Wali"],
    ["100", "Aisyah Putri", "P", "17/05/2014", "aktif", "7a", "Budi", "0812-3456-7890"],
  ]);
  const [baris] = validasiImpor("siswa", rekaman, konteksSiswa());
  assert.deepEqual(baris.errors, []);
  assert.equal(baris.aksi, "perbarui");
  assert.equal(baris.data && "rombelId" in baris.data ? baris.data.rombelId : null, "r1");
  assert.equal(
    baris.data && "noWhatsAppWali" in baris.data ? baris.data.noWhatsAppWali : null,
    "6281234567890",
  );
  assert.equal(
    baris.data && "tanggalLahir" in baris.data ? baris.data.tanggalLahir : null,
    "2014-05-17",
  );
});

test("siswa error: tanpa kunci, duplikat NISN silang, rombel ambigu/tidak ada, WA invalid", () => {
  const { rekaman } = petakanTabel("siswa", [
    ["NIS", "NISN", "Nama", "Rombel", "No WhatsApp Wali"],
    ["", "", "Tanpa Kunci", "", ""],
    ["1", "0012345678", "Satu", "1A", ""],
    ["2", "0012345678", "Dua", "9Z", "123"],
    ["3", "abc", "", "", ""],
  ]);
  const baris = validasiImpor("siswa", rekaman, konteksSiswa());
  assert.match(baris[0].errors.join(" "), /NIS atau NISN wajib/);
  assert.match(baris[1].errors.join(" "), /ambigu/);
  assert.match(baris[2].errors.join(" "), /duplikat dengan baris 3/);
  assert.match(baris[2].errors.join(" "), /tidak ditemukan/);
  assert.match(baris[2].errors.join(" "), /No WhatsApp wali/);
  assert.match(baris[3].errors.join(" "), /NISN .* hanya angka/);
  assert.match(baris[3].errors.join(" "), /Nama wajib/);
  assert.ok(baris.every((b) => b.data === null));
});

test("tanggal impor: ISO, lokal, seri Excel, dan tanggal mustahil", () => {
  assert.equal(parseTanggalImpor("2014-05-17"), "2014-05-17");
  assert.equal(parseTanggalImpor("17/05/2014"), "2014-05-17");
  assert.equal(parseTanggalImpor("41776"), "2014-05-17"); // seri Excel
  assert.equal(parseTanggalImpor("31/02/2014"), "tidak-valid");
  assert.equal(parseTanggalImpor("besok"), "tidak-valid");
  assert.equal(parseTanggalImpor(""), null);
});

// --- Validasi guru / rombel / mapel ---

test("guru: kunci email huruf kecil, duplikat, status aktif", () => {
  const konteks = konteksValidasiKosong();
  konteks.guruIdPerEmail.set("dewi@sekolah.sch.id", "guru-lama");
  const { rekaman } = petakanTabel("guru", [
    ["Email", "Nama", "Status Aktif"],
    ["Dewi@Sekolah.sch.id", "Dewi Lestari", "Aktif"],
    ["dewi@sekolah.sch.id", "Dewi Lagi", "Nonaktif"],
    ["bukan-email", "Salah", "Mungkin"],
  ]);
  const baris = validasiImpor("guru", rekaman, konteks);
  assert.equal(baris[0].aksi, "perbarui");
  assert.equal(baris[0].data && "isAktif" in baris[0].data ? baris[0].data.isAktif : null, true);
  assert.match(baris[1].errors.join(" "), /duplikat/);
  assert.match(baris[2].errors.join(" "), /Email .* tidak valid/);
  assert.match(baris[2].errors.join(" "), /Status aktif/);
});

test("rombel: jenjang harus aktif, kapasitas, duplikat, tahun aktif wajib", () => {
  const konteks = konteksValidasiKosong();
  konteks.jenjangAktif = ["SD", "MTs"];
  konteks.tahunAktifAda = true;
  konteks.rombelAda.add("mts|kelas 7|7a");
  const { rekaman } = petakanTabel("rombel", [
    ["Jenjang", "Tingkat", "Rombel", "Kapasitas"],
    ["mts", "Kelas 7", "7A", "32"],
    ["SMA", "Kelas 10", "10A", "32"],
    ["SD", "Kelas 1", "1A", "0"],
    ["MTs", "Kelas 7", "7A", "30"],
  ]);
  const baris = validasiImpor("rombel", rekaman, konteks);
  assert.equal(baris[0].aksi, "perbarui");
  assert.equal(
    baris[0].data && "jenjangKode" in baris[0].data ? baris[0].data.jenjangKode : null,
    "MTs",
  );
  assert.match(baris[1].errors.join(" "), /bukan jenjang aktif/);
  assert.match(baris[2].errors.join(" "), /Kapasitas/);
  assert.match(baris[3].errors.join(" "), /duplikat/);

  const tanpaTahun = konteksValidasiKosong();
  tanpaTahun.jenjangAktif = ["MTs"];
  assert.throws(() => validasiImpor("rombel", rekaman, tanpaTahun), /Tahun ajaran aktif/);
});

test("mapel: kode huruf besar, duplikat beda huruf, label baru/perbarui", () => {
  const konteks = konteksValidasiKosong();
  konteks.mapelIdPerKode.set("MTK", "mapel-lama");
  const { rekaman } = petakanTabel("mapel", [
    ["Kode", "Nama", "Kelompok"],
    ["mtk", "Matematika", "Umum"],
    ["MTK", "Matematika Lagi", "Umum"],
    ["B.ING", "Bahasa Inggris", ""],
  ]);
  const baris = validasiImpor("mapel", rekaman, konteks);
  assert.equal(baris[0].aksi, "perbarui");
  assert.equal(baris[0].data && "kode" in baris[0].data ? baris[0].data.kode : null, "MTK");
  assert.match(baris[1].errors.join(" "), /duplikat/);
  assert.equal(baris[2].aksi, "baru");
});

// --- Payload pratinjau ---

test("payload pratinjau bolak-balik dan menolak payload asing", () => {
  const { kolom, rekaman } = petakanTabel("mapel", [
    ["Kode", "Nama"],
    ["MTK", "Matematika"],
  ]);
  const payload = buatPayloadImpor("mapel", kolom, rekaman);
  const hasil = bacaPayloadImpor(payload, "mapel");
  assert.deepEqual(hasil.rekaman, rekaman);
  assert.throws(() => bacaPayloadImpor(payload, "siswa"), ImporDataError);
  assert.throws(() => bacaPayloadImpor('{"v":1,"jenis":"mapel","kolom":["jahat"],"baris":[[2,"x"]]}', "mapel"), ImporDataError);
  assert.throws(() => bacaPayloadImpor("bukan json", "mapel"), ImporDataError);
});
