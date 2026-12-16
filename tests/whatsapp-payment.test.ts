import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TEMPLATE_WA_BAWAAN,
  normalisasiNomorWhatsApp,
  pengirimWhatsApp,
  placeholderTidakDikenal,
  renderTemplateWhatsApp,
  tampilNomorWhatsApp,
  tautanWaMe,
  validasiTemplateWhatsApp,
} from "../src/lib/whatsapp";
import {
  buatKodeDemo,
  metodePembayaranSah,
  transisiPengajuan,
  validasiNominalPengajuan,
} from "../src/lib/pembayaran-demo";
import { bolehAksesBerkas } from "../src/lib/berkas";

test("normalisasi nomor WhatsApp Indonesia 08 -> 628", () => {
  assert.equal(normalisasiNomorWhatsApp("0812-3456-7890"), "6281234567890");
  assert.equal(normalisasiNomorWhatsApp("+62 812 3456 7890"), "6281234567890");
  assert.equal(normalisasiNomorWhatsApp("6281234567890"), "6281234567890");
  assert.equal(normalisasiNomorWhatsApp("81234567890"), "6281234567890");
  assert.equal(normalisasiNomorWhatsApp("(0812) 3456.7890"), "6281234567890");
  assert.equal(tampilNomorWhatsApp("6281234567890"), "0812-3456-7890");
});

test("nomor tidak valid ditolak", () => {
  assert.equal(normalisasiNomorWhatsApp(""), null);
  assert.equal(normalisasiNomorWhatsApp(null), null);
  assert.equal(normalisasiNomorWhatsApp("0215551234"), null); // telepon rumah
  assert.equal(normalisasiNomorWhatsApp("08123"), null); // terlalu pendek
  assert.equal(normalisasiNomorWhatsApp("+1 555 123 4567"), null); // luar negeri
  assert.equal(normalisasiNomorWhatsApp("bukan nomor"), null);
});

test("tautan wa.me membawa nomor ternormalisasi dan teks ter-encode", () => {
  const tautan = tautanWaMe("6281234567890", "Halo Bapak/Ibu,\nSPP Rp150.000");
  assert.equal(
    tautan,
    "https://wa.me/6281234567890?text=Halo%20Bapak%2FIbu%2C%0ASPP%20Rp150.000",
  );
  assert.equal(pengirimWhatsApp.mode, "wa.me-manual");
  assert.equal(
    pengirimWhatsApp.tautanKirim({
      nomorWhatsApp: "6281234567890",
      isiPesan: "Tes",
    }),
    "https://wa.me/6281234567890?text=Tes",
  );
});

test("template: placeholder aman saja, render snapshot", () => {
  assert.deepEqual(placeholderTidakDikenal(TEMPLATE_WA_BAWAAN.TAGIHAN_SPP), []);
  assert.equal(validasiTemplateWhatsApp(TEMPLATE_WA_BAWAAN.PENGUMUMAN).ok, true);
  assert.equal(
    validasiTemplateWhatsApp("Halo {nama}, sandi Anda {kataSandi}").ok,
    false,
  );
  assert.equal(validasiTemplateWhatsApp("   ").ok, false);
  const hasil = renderTemplateWhatsApp(
    "Halo {nama}, SPP {namaSiswa} sisa {sisa}. {rahasia}",
    { nama: "Wali Demo", namaSiswa: "Siswa Demo Satu", sisa: "Rp50.000" },
  );
  assert.equal(hasil, "Halo Wali Demo, SPP Siswa Demo Satu sisa Rp50.000.");
  // Nilai kosong tampil "-" agar pesan tidak janggal.
  assert.equal(renderTemplateWhatsApp("Kelas {kelas}", {}), "Kelas -");
});

test("kode QRIS/VA demo selalu berlabel DEMO", () => {
  assert.match(buatKodeDemo("QRIS_DEMO", "abc123def456")!, /^QRIS-DEMO-[A-Z0-9]+$/);
  assert.match(buatKodeDemo("VA_DEMO", "1234567890abcdef")!, /^VA-DEMO-8808\d+$/);
  assert.equal(buatKodeDemo("TRANSFER_MANUAL", "abc"), null);
  assert.equal(metodePembayaranSah("QRIS_DEMO"), "QRIS");
  assert.equal(metodePembayaranSah("VA_DEMO"), "TRANSFER");
  assert.equal(metodePembayaranSah("TRANSFER_MANUAL"), "TRANSFER");
});

test("nominal pengajuan dibatasi sisa tagihan", () => {
  assert.equal(validasiNominalPengajuan(50000, 50000).ok, true);
  assert.equal(validasiNominalPengajuan(50001, 50000).ok, false);
  assert.equal(validasiNominalPengajuan(0, 50000).ok, false);
  assert.equal(validasiNominalPengajuan(-1, 50000).ok, false);
  assert.equal(validasiNominalPengajuan(1000, 0).ok, false);
});

test("transisi pengajuan: dobel setujui/tolak ditolak", () => {
  assert.equal(transisiPengajuan("MENUNGGU", "SETUJUI"), "DISETUJUI");
  assert.equal(transisiPengajuan("MENUNGGU", "TOLAK"), "DITOLAK");
  assert.equal(transisiPengajuan("DISETUJUI", "SETUJUI"), null);
  assert.equal(transisiPengajuan("DISETUJUI", "TOLAK"), null);
  assert.equal(transisiPengajuan("DITOLAK", "SETUJUI"), null);
});

test("bukti bayar: bendahara dan pengunggah sendiri, bukan wali lain", () => {
  const dasar = {
    kategori: "BUKTI_BAYAR" as const,
    visibilitas: "PRIVAT" as const,
    madrasahIdBerkas: "tenant-a",
    uploadAktif: true,
    landingAktif: false,
    landingTerbit: false,
    diunggahOlehId: "wali-1",
  };
  assert.equal(
    bolehAksesBerkas({
      ...dasar,
      sesi: { madrasahId: "tenant-a", role: "BENDAHARA", userId: "bendahara" },
    }),
    true,
  );
  assert.equal(
    bolehAksesBerkas({
      ...dasar,
      sesi: { madrasahId: "tenant-a", role: "WALI_MURID", userId: "wali-1" },
    }),
    true,
  );
  assert.equal(
    bolehAksesBerkas({
      ...dasar,
      sesi: { madrasahId: "tenant-a", role: "WALI_MURID", userId: "wali-2" },
    }),
    false,
  );
  assert.equal(
    bolehAksesBerkas({
      ...dasar,
      sesi: { madrasahId: "tenant-b", role: "WALI_MURID", userId: "wali-1" },
    }),
    false,
  );
  assert.equal(bolehAksesBerkas({ ...dasar, sesi: null }), false);
});
