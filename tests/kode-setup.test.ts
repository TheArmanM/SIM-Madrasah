import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buatKodeSetupMentah,
  hashKodeSetup,
  kodeSetupMasihBerlaku,
  normalisasiKodeSetup,
} from "../src/lib/kode-setup";

test("kode baru berformat kelompok Crockford dan unik", () => {
  const a = buatKodeSetupMentah();
  const b = buatKodeSetupMentah();
  assert.match(a, /^setup-(?:[0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
  assert.notEqual(a, b);
});

test("verifikasi menerima salinan dengan spasi, baris baru, huruf kecil, tanpa tanda hubung", () => {
  const kode = buatKodeSetupMentah();
  const tersimpan = hashKodeSetup(kode);
  const salinanBerantakan = `  ${kode.toLowerCase().replace(/-/g, " \n ")}  `;
  assert.equal(hashKodeSetup(salinanBerantakan), tersimpan);
  assert.equal(
    hashKodeSetup(kode.replace(/-/g, "")),
    tersimpan,
  );
});

test("kode lama base64url tetap terverifikasi persis, spasi salinan dibuang", () => {
  const lama = "setup-AbC_dEf-1234567890_AbC_dEf-1234567890_XyZ";
  assert.equal(normalisasiKodeSetup(` ${lama}\n`), lama);
  assert.equal(hashKodeSetup(`setup-AbC_dEf-1234\n567890_AbC_dEf-1234567890_XyZ`), hashKodeSetup(lama));
  assert.notEqual(hashKodeSetup(lama.toLowerCase()), hashKodeSetup(lama));
});

test("sekali pakai dan kedaluwarsa ditolak", () => {
  const sekarang = new Date("2026-12-17T03:43:00+07:00");
  const dasar = {
    dipakaiAt: null,
    berakhirAt: new Date(sekarang.getTime() + 15 * 60_000),
    dibuatOleh: { isAktif: true, deletedAt: null },
  };
  assert.equal(kodeSetupMasihBerlaku(dasar, sekarang), true);
  assert.equal(
    kodeSetupMasihBerlaku({ ...dasar, dipakaiAt: sekarang }, sekarang),
    false,
  );
  assert.equal(
    kodeSetupMasihBerlaku(
      dasar,
      new Date(sekarang.getTime() + 15 * 60_000 + 1),
    ),
    false,
  );
  assert.equal(
    kodeSetupMasihBerlaku(
      { ...dasar, dibuatOleh: { isAktif: false, deletedAt: null } },
      sekarang,
    ),
    false,
  );
  assert.equal(kodeSetupMasihBerlaku(null, sekarang), false);
});
