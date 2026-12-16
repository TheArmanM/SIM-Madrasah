import assert from "node:assert/strict";
import { test } from "node:test";
import {
  UKURAN_MAKS_BERKAS,
  bolehAksesBerkas,
  deteksiTipeBerkas,
  namaBerkasAman,
  pathKembaliAman,
  validasiBerkas,
  visibilitasAman,
} from "../src/lib/berkas";
import {
  landingTampilPublik,
  slugDariHost,
  tautanPetaAman,
  transisiLanding,
  warnaAksenDariKode,
} from "../src/lib/landing-madrasah";

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01,
]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PDF = new TextEncoder().encode("%PDF-1.7\nisi");
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);

test("deteksi tipe dari magic bytes, bukan nama/klaim", () => {
  assert.equal(deteksiTipeBerkas(PNG)?.mimeType, "image/png");
  assert.equal(deteksiTipeBerkas(JPEG)?.mimeType, "image/jpeg");
  assert.equal(deteksiTipeBerkas(PDF)?.mimeType, "application/pdf");
  assert.equal(deteksiTipeBerkas(EXE), null);
});

test("validasi berkas: valid lolos, invalid ditolak", () => {
  assert.equal(
    validasiBerkas({
      kategori: "PPDB",
      ukuranBytes: PNG.length,
      mimeKlaim: "image/png",
      data: PNG,
    }).ok,
    true,
  );
  // Isi executable menyamar sebagai PNG ditolak.
  assert.equal(
    validasiBerkas({
      kategori: "PPDB",
      ukuranBytes: EXE.length,
      mimeKlaim: "image/png",
      data: EXE,
    }).ok,
    false,
  );
  // Klaim MIME tidak cocok dengan isi ditolak.
  assert.equal(
    validasiBerkas({
      kategori: "PPDB",
      ukuranBytes: PDF.length,
      mimeKlaim: "image/png",
      data: PDF,
    }).ok,
    false,
  );
  // PDF tidak boleh untuk kategori foto.
  assert.equal(
    validasiBerkas({
      kategori: "FOTO_SISWA",
      ukuranBytes: PDF.length,
      mimeKlaim: "application/pdf",
      data: PDF,
    }).ok,
    false,
  );
  // Melebihi 2 MiB ditolak.
  assert.equal(
    validasiBerkas({
      kategori: "ARSIP_SURAT",
      ukuranBytes: UKURAN_MAKS_BERKAS + 1,
      mimeKlaim: "application/pdf",
      data: PDF,
    }).ok,
    false,
  );
});

test("nama aman dan visibilitas: berkas sensitif tidak pernah publik", () => {
  const tipe = deteksiTipeBerkas(PNG)!;
  assert.equal(
    namaBerkasAman("../../KK Siswa (1).exe", tipe),
    "kk-siswa-1.png",
  );
  assert.equal(visibilitasAman("PPDB", "PUBLIK"), "PRIVAT");
  assert.equal(visibilitasAman("FOTO_SISWA", "PUBLIK"), "PRIVAT");
  assert.equal(visibilitasAman("GALERI", "PUBLIK"), "PUBLIK");
  assert.equal(pathKembaliAman("https://jahat.example"), "/berkas");
  assert.equal(pathKembaliAman("/ppdb/abc123"), "/ppdb/abc123");
});

const dasar = {
  madrasahIdBerkas: "tenant-a",
  uploadAktif: true,
  landingAktif: true,
  landingTerbit: true,
};

test("akses berkas privat: tenant dan role ditegakkan", () => {
  const ppdb = { ...dasar, kategori: "PPDB" as const, visibilitas: "PRIVAT" as const };
  assert.equal(
    bolehAksesBerkas({ ...ppdb, sesi: { madrasahId: "tenant-a", role: "TATA_USAHA" } }),
    true,
  );
  assert.equal(
    bolehAksesBerkas({ ...ppdb, sesi: { madrasahId: "tenant-a", role: "KEPALA_MADRASAH" } }),
    true,
  );
  // Guru tidak membuka berkas PPDB.
  assert.equal(
    bolehAksesBerkas({ ...ppdb, sesi: { madrasahId: "tenant-a", role: "GURU" } }),
    false,
  );
  // Tenant lain dan pengunjung publik ditolak.
  assert.equal(
    bolehAksesBerkas({ ...ppdb, sesi: { madrasahId: "tenant-b", role: "ADMIN_MADRASAH" } }),
    false,
  );
  assert.equal(bolehAksesBerkas({ ...ppdb, sesi: null }), false);
  // Entitlement upload mati menutup akses privat.
  assert.equal(
    bolehAksesBerkas({
      ...ppdb,
      uploadAktif: false,
      sesi: { madrasahId: "tenant-a", role: "ADMIN_MADRASAH" },
    }),
    false,
  );
});

test("akses berkas publik: hanya aset landing saat landing terbit", () => {
  const galeri = {
    ...dasar,
    kategori: "GALERI" as const,
    visibilitas: "PUBLIK" as const,
    sesi: null,
  };
  assert.equal(bolehAksesBerkas(galeri), true);
  // Landing masih draf: publik ditolak.
  assert.equal(bolehAksesBerkas({ ...galeri, landingTerbit: false }), false);
  // Entitlement landing mati: publik ditolak.
  assert.equal(bolehAksesBerkas({ ...galeri, landingAktif: false }), false);
  // Berkas PPDB bertanda publik (tidak seharusnya terjadi) tetap ditolak.
  assert.equal(
    bolehAksesBerkas({ ...galeri, kategori: "PPDB" as const }),
    false,
  );
});

test("transisi landing: admin ajukan, kepala setujui/tolak", () => {
  assert.equal(transisiLanding("DRAF", "AJUKAN", "ADMIN_MADRASAH"), "MENUNGGU_PERSETUJUAN");
  assert.equal(transisiLanding("DRAF", "AJUKAN", "KEPALA_MADRASAH"), null);
  assert.equal(
    transisiLanding("MENUNGGU_PERSETUJUAN", "SETUJUI", "KEPALA_MADRASAH"),
    "TERBIT",
  );
  // Admin tidak dapat menyetujui pengajuannya sendiri.
  assert.equal(
    transisiLanding("MENUNGGU_PERSETUJUAN", "SETUJUI", "ADMIN_MADRASAH"),
    null,
  );
  assert.equal(
    transisiLanding("MENUNGGU_PERSETUJUAN", "TOLAK", "KEPALA_MADRASAH"),
    "DRAF",
  );
  // Edit saat terbit kembali ke draf; kepala tidak mengedit isi.
  assert.equal(transisiLanding("TERBIT", "EDIT", "ADMIN_MADRASAH"), "DRAF");
  assert.equal(transisiLanding("DRAF", "EDIT", "KEPALA_MADRASAH"), null);
  assert.equal(transisiLanding("TERBIT", "TURUNKAN", "KEPALA_MADRASAH"), "DRAF");
});

test("landing publik hanya bila entitlement aktif dan terbit", () => {
  const ok = {
    entitlementAktif: true,
    status: "TERBIT" as const,
    langgananNonaktif: false,
    penghapusanDiminta: false,
  };
  assert.equal(landingTampilPublik(ok), true);
  assert.equal(landingTampilPublik({ ...ok, status: "DRAF" }), false);
  assert.equal(
    landingTampilPublik({ ...ok, status: "MENUNGGU_PERSETUJUAN" }),
    false,
  );
  assert.equal(landingTampilPublik({ ...ok, entitlementAktif: false }), false);
  assert.equal(landingTampilPublik({ ...ok, langgananNonaktif: true }), false);
});

test("warna aksen terbatas, tautan peta https, slug dari host", () => {
  assert.equal(warnaAksenDariKode("NAVY").kode, "NAVY");
  assert.equal(warnaAksenDariKode("MERAH-BEBAS").kode, "EMERALD");
  assert.equal(tautanPetaAman("javascript:alert(1)"), null);
  assert.equal(
    tautanPetaAman("https://maps.google.com/?q=Madrasah"),
    "https://maps.google.com/?q=Madrasah",
  );
  assert.equal(slugDariHost("madrasah-demo.sim-madrasah.my.id"), "madrasah-demo");
  assert.equal(slugDariHost("app.sim-madrasah.my.id"), null);
  assert.equal(slugDariHost("sim-madrasah.my.id"), null);
  assert.equal(slugDariHost("madrasah-demo.contoh.com"), null);
});
