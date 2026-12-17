import assert from "node:assert/strict";
import { test } from "node:test";
import { dataJenjangTenant, parseKodeJenjang } from "../src/lib/jenjang";

test("pilihan jenjang operator dibersihkan dan diurutkan standar", () => {
  assert.deepEqual(parseKodeJenjang(["MA", "MTs", "MTs", "SD", "SMA", "asing", ""]), ["SD", "MTs", "SMA", "MA"]);
  assert.deepEqual(parseKodeJenjang([]), []);
});

test("tenant MTs saja hanya MTs yang aktif, baris lain tetap ada nonaktif", () => {
  const rows = dataJenjangTenant("m1", ["MTs"]);
  assert.equal(rows.length, 9);
  assert.deepEqual(rows.filter((r) => r.isAktif).map((r) => r.kode), ["MTs"]);
});

test("pendaftaran publik belum dikonfirmasi: tidak ada jenjang aktif", () => {
  assert.equal(dataJenjangTenant("m1", []).some((r) => r.isAktif), false);
});
