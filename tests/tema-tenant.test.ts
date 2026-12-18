import assert from "node:assert/strict";
import { test } from "node:test";
import {
  brandTema,
  labelRoleTema,
  satuanTenant,
  temaDariJenjang,
} from "../src/lib/tema-tenant";

test("tenant umum biru, madrasah emerald, brand tunggal SIM Sekolah", () => {
  assert.equal(temaDariJenjang(["SD"]), "sekolah");
  assert.equal(temaDariJenjang(["SMP", "SMA", "SMK"]), "sekolah");
  assert.equal(temaDariJenjang(["MI"]), "madrasah");
  assert.equal(temaDariJenjang(["RA", "MTs", "MA", "MAK"]), "madrasah");
  assert.equal(brandTema("sekolah"), "SIM Sekolah");
  assert.equal(brandTema("madrasah"), "SIM Sekolah");
});

test("tenant campuran netral biru, belum ada jenjang ikut host", () => {
  assert.equal(temaDariJenjang(["SD", "MI"]), "sekolah");
  assert.equal(satuanTenant(["SD", "MI"]), "sekolah/madrasah");
  assert.equal(temaDariJenjang([], "sekolah"), "sekolah");
  assert.equal(temaDariJenjang([], "madrasah"), "madrasah");
  assert.equal(satuanTenant(["SMA"]), "sekolah");
  assert.equal(satuanTenant(["MTs"]), "madrasah");
});

test("label kepala/admin mengikuti tema", () => {
  assert.equal(labelRoleTema("KEPALA_MADRASAH", "sekolah"), "Kepala Sekolah");
  assert.equal(labelRoleTema("KEPALA_MADRASAH", "madrasah"), "Kepala Madrasah");
  assert.equal(labelRoleTema("ADMIN_MADRASAH", "sekolah"), "Admin Sekolah");
  assert.equal(labelRoleTema("GURU", "sekolah"), "Guru");
});
