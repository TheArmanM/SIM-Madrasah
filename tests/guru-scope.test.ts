import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buatGuruScope,
  parsePasanganForm,
  saringRekapMapel,
  scopeBolehMapel,
  scopeBolehPasangan,
  scopeBolehRombel,
  scopeBolehRombelWali,
  scopeMapelUntukRombel,
  wherePasanganScope,
  whereSiswaScope,
} from "../src/lib/guru-scope";

const pengampu = [
  { guruId: "g1", rombelId: "r1", mataPelajaranId: "m1" },
  { guruId: "g1", rombelId: "r2", mataPelajaranId: "m1" },
  { guruId: "g1", rombelId: "r1", mataPelajaranId: "m2" },
];

test("Admin/Kepala/TU lintas, Guru terbatas", () => {
  for (const role of ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA", "BENDAHARA"] as const) {
    const scope = buatGuruScope({ role, pengampu });
    assert.equal(scope.lintas, true);
    assert.equal(scopeBolehPasangan(scope, "rX", "mX"), true);
    assert.equal(scopeMapelUntukRombel(scope, "rX"), null);
    assert.deepEqual(wherePasanganScope(scope), {});
  }
  const guru = buatGuruScope({ role: "GURU", guru: { id: "g1", nama: "Guru" }, pengampu });
  assert.equal(guru.lintas, false);
  assert.equal(guru.kosong, false);
  assert.equal(guru.pesanKosong, null);
});

test("guru hanya pasangan ampuan; wali tidak membuka mapel lain", () => {
  const scope = buatGuruScope({
    role: "GURU",
    guru: { id: "g1", nama: "Guru" },
    pengampu,
    rombelWali: [{ id: "r3", nama: "7C" }],
    tahunAjaranId: "t1",
  });
  assert.equal(scopeBolehPasangan(scope, "r1", "m1"), true);
  assert.equal(scopeBolehPasangan(scope, "r2", "m2"), false);
  assert.equal(scopeBolehPasangan(scope, "r3", "m1"), false);
  assert.equal(scopeBolehRombel(scope, "r3"), true);
  assert.equal(scopeBolehRombel(scope, "r9"), false);
  assert.equal(scopeBolehRombelWali(scope, "r3"), true);
  assert.equal(scopeBolehRombelWali(scope, "r1"), false);
  assert.equal(scopeBolehMapel(scope, "m2"), true);
  assert.equal(scopeBolehMapel(scope, "m9"), false);
  assert.deepEqual(scopeMapelUntukRombel(scope, "r1")?.sort(), ["m1", "m2"]);
  assert.deepEqual(scopeMapelUntukRombel(scope, "r3"), []);
  assert.deepEqual(scope.rombelIds.sort(), ["r1", "r2", "r3"]);
});

test("guru belum ditautkan / tanpa pengampu: kosong + pesan hubungi Admin", () => {
  const belumTaut = buatGuruScope({ role: "GURU" });
  assert.equal(belumTaut.kosong, true);
  assert.match(belumTaut.pesanKosong ?? "", /belum ditautkan/);
  assert.match(belumTaut.pesanKosong ?? "", /Hubungi Admin/);
  assert.equal(scopeBolehRombel(belumTaut, "r1"), false);
  assert.deepEqual(wherePasanganScope(belumTaut), { rombelId: { in: [] } });

  const tanpaAmpuan = buatGuruScope({ role: "GURU", guru: { id: "g1", nama: "Guru" } });
  assert.equal(tanpaAmpuan.kosong, true);
  assert.match(tanpaAmpuan.pesanKosong ?? "", /Hubungi Admin/);

  const hanyaWali = buatGuruScope({
    role: "GURU",
    guru: { id: "g1", nama: "Guru" },
    rombelWali: [{ id: "r3", nama: "7C" }],
  });
  assert.equal(hanyaWali.kosong, false);
  assert.match(hanyaWali.pesanKosong ?? "", /wali kelas/);
  assert.equal(scopeBolehRombel(hanyaWali, "r3"), true);
  assert.equal(scopeBolehPasangan(hanyaWali, "r3", "m1"), false);
});

test("where siswa guru terfilter rombel ampuan/wali tahun aktif", () => {
  const scope = buatGuruScope({
    role: "GURU",
    guru: { id: "g1", nama: "Guru" },
    pengampu,
    rombelWali: [{ id: "r3", nama: "7C" }],
    tahunAjaranId: "t1",
  });
  assert.deepEqual(whereSiswaScope(scope), {
    penempatanSiswa: {
      some: { rombelId: { in: ["r1", "r2", "r3"] }, tahunAjaranId: "t1" },
    },
  });
});

test("parse pasangan form dan saring rekap menghitung ulang rata-rata", () => {
  assert.deepEqual(parsePasanganForm("r1::m1"), { rombelId: "r1", mataPelajaranId: "m1" });
  assert.equal(parsePasanganForm("r1"), null);
  assert.equal(parsePasanganForm(""), null);
  assert.equal(parsePasanganForm("r1::m1::x"), null);

  const mapel = [{ id: "m1" }, { id: "m2" }];
  const baris = [
    { siswaId: "s1", nama: "A", nis: null, nilaiPerMapel: new Map([["m1", 80], ["m2", 40]]), rataRata: 60 },
    { siswaId: "s2", nama: "B", nis: null, nilaiPerMapel: new Map([["m1", 90], ["m2", 100]]), rataRata: 95 },
  ];
  const hasil = saringRekapMapel(mapel, baris, ["m1"]);
  assert.deepEqual(hasil.mapelList.map((m) => m.id), ["m1"]);
  assert.deepEqual(hasil.baris.map((b) => [b.siswaId, b.rataRata]), [["s2", 90], ["s1", 80]]);
  assert.equal(saringRekapMapel(mapel, baris, null).baris[0].rataRata, 60);
});
