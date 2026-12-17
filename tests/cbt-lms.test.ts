import assert from "node:assert/strict";
import { test } from "node:test";
import { acakDeterministik, nilaiPilihanGanda, ujianBisaDikerjakan, batasPengerjaan } from "../src/lib/cbt-lms";

test("acak soal deterministik per pengerjaan", () => {
  assert.deepEqual(acakDeterministik([1,2,3,4], "abc"), acakDeterministik([1,2,3,4], "abc"));
  assert.deepEqual([...acakDeterministik([1,2,3,4], "abc")].sort(), [1,2,3,4]);
});
test("nilai PG otomatis", () => {
  assert.equal(nilaiPilihanGanda("12", "12", 10), 10);
  assert.equal(nilaiPilihanGanda("11", "12", 10), 0);
  assert.equal(nilaiPilihanGanda("x", null, 10), 0);
});
test("jadwal dan batas durasi ujian", () => {
  const mulai = new Date("2026-12-17T08:00:00Z"), selesai = new Date("2026-12-17T10:00:00Z");
  assert.equal(ujianBisaDikerjakan(new Date("2026-12-17T09:00:00Z"), mulai, selesai), true);
  assert.equal(ujianBisaDikerjakan(new Date("2026-12-17T07:00:00Z"), mulai, selesai), false);
  assert.equal(batasPengerjaan(new Date("2026-12-17T09:30:00Z"), 60, selesai).toISOString(), selesai.toISOString());
});
import { nomorSoalKosong, formatSisaWaktu } from "../src/lib/cbt-lms";
test("soal kosong dan format sisa waktu CBT", () => {
  assert.deepEqual(nomorSoalKosong(["a", "b", "c"], { a: "x", b: "  ", c: "" }), [2, 3]);
  assert.deepEqual(nomorSoalKosong(["a"], { a: "y" }), []);
  assert.equal(formatSisaWaktu(61_000), "01:01");
  assert.equal(formatSisaWaktu(3_661_000), "1:01:01");
  assert.equal(formatSisaWaktu(-5), "00:00");
});
