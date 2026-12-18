import assert from "node:assert/strict";
import { test } from "node:test";
import {
  namaRecordTxt,
  normalisasiDomain,
  periksaDnsTxt,
  txtCocok,
  validasiPengajuanDomain,
} from "../src/lib/domain-khusus";
import {
  adalahHostPlatform,
  rencanaRewriteDomainKhusus,
  tujuanRedirectBrandLama,
} from "../src/lib/routing-domain";

test("normalisasi domain: URL, huruf besar, port, titik akhir", () => {
  assert.deepEqual(normalisasiDomain("https://MTSContoh.sch.id/ppdb"), {
    ok: true,
    domain: "mtscontoh.sch.id",
  });
  assert.deepEqual(normalisasiDomain("  www.madrasahku.id.  "), {
    ok: true,
    domain: "www.madrasahku.id",
  });
  assert.deepEqual(normalisasiDomain("madrasahku.id:443"), {
    ok: true,
    domain: "madrasahku.id",
  });
});

test("normalisasi domain: nama internasional menjadi punycode", () => {
  const hasil = normalisasiDomain("münchen-madrasah.de");
  assert.equal(hasil.ok, true);
  if (hasil.ok) assert.match(hasil.domain, /^xn--/);
});

test("domain tidak valid ditolak", () => {
  for (const mentah of [
    "",
    "bukan domain",
    "tanpa-akhiran",
    "-awal-hyphen.sch.id",
    "akhir-hyphen-.sch.id",
    "ada_underscore.sch.id",
    "192.168.1.1",
    "localhost",
    "madrasah.local",
    "a..sch.id",
    "domain.c",
  ]) {
    assert.equal(normalisasiDomain(mentah).ok, false, mentah);
  }
});

test("domain platform dan vercel.app tidak dapat diajukan", () => {
  for (const mentah of [
    "sim-madrasah.my.id",
    "app.sim-madrasah.my.id",
    "madrasah-demo.sim-madrasah.my.id",
    "si-madrasah.vercel.app",
    "vercel.app",
  ]) {
    assert.equal(normalisasiDomain(mentah).ok, false, mentah);
  }
});

test("pengajuan: entitlement mati ditolak", () => {
  const hasil = validasiPengajuanDomain({
    entitlementAktif: false,
    domainMentah: "mtscontoh.sch.id",
    domainSudahTerdaftar: false,
    jumlahAktifTenant: 0,
  });
  assert.equal(hasil.ok, false);
});

test("pengajuan: duplikat dan kuota penuh ditolak", () => {
  assert.equal(
    validasiPengajuanDomain({
      entitlementAktif: true,
      domainMentah: "mtscontoh.sch.id",
      domainSudahTerdaftar: true,
      jumlahAktifTenant: 0,
    }).ok,
    false,
  );
  assert.equal(
    validasiPengajuanDomain({
      entitlementAktif: true,
      domainMentah: "mtscontoh.sch.id",
      domainSudahTerdaftar: false,
      jumlahAktifTenant: 3,
    }).ok,
    false,
  );
  assert.deepEqual(
    validasiPengajuanDomain({
      entitlementAktif: true,
      domainMentah: "MTSContoh.sch.id",
      domainSudahTerdaftar: false,
      jumlahAktifTenant: 1,
    }),
    { ok: true, domain: "mtscontoh.sch.id" },
  );
});

test("TXT cocok: potongan record digabung, token lain ditolak", () => {
  const token = "sim-madrasah-verify=abc123";
  assert.equal(txtCocok([[token]], token), true);
  assert.equal(
    txtCocok([["sim-madrasah-verify=", "abc123"], ["lain"]], token),
    true,
  );
  assert.equal(txtCocok([["sim-madrasah-verify=beda"]], token), false);
  assert.equal(txtCocok([], token), false);
  assert.equal(
    namaRecordTxt("mtscontoh.sch.id"),
    "_sim-madrasah-verify.mtscontoh.sch.id",
  );
});

test("periksa DNS via resolver mock: cocok, tidak cocok, error aman", async () => {
  const token = "sim-madrasah-verify=abc123";
  const cocok = await periksaDnsTxt("mtscontoh.sch.id", token, async (nama) => {
    assert.equal(nama, "_sim-madrasah-verify.mtscontoh.sch.id");
    return [[token]];
  });
  assert.equal(cocok.cocok, true);

  const beda = await periksaDnsTxt("mtscontoh.sch.id", token, async () => [
    ["sim-madrasah-verify=token-lain"],
  ]);
  assert.equal(beda.cocok, false);

  const belumAda = await periksaDnsTxt(
    "mtscontoh.sch.id",
    token,
    async () => {
      const e = new Error("queryTxt ENOTFOUND") as Error & { code: string };
      e.code = "ENOTFOUND";
      throw e;
    },
  );
  assert.equal(belumAda.cocok, false);
  assert.match(belumAda.pesan, /belum ditemukan/);

  const timeout = await periksaDnsTxt(
    "mtscontoh.sch.id",
    token,
    () => new Promise<string[][]>(() => {}),
    20,
  );
  assert.equal(timeout.cocok, false);
  assert.match(timeout.pesan, /kehabisan waktu/);
});

const pemetaanTerverifikasi = {
  domain: "mtscontoh.sch.id",
  slug: "mts-contoh",
  status: "TERVERIFIKASI",
  entitlementAktif: true,
  landingTerbit: true,
};

test("routing: host platform tidak pernah diubah", () => {
  for (const host of [
    "sim-madrasah.my.id",
    "app.sim-madrasah.my.id",
    "www.sim-madrasah.my.id",
    "si-madrasah.vercel.app",
    "localhost:3000",
  ]) {
    assert.equal(adalahHostPlatform(host), true, host);
    assert.deepEqual(
      rencanaRewriteDomainKhusus({
        host,
        pathname: "/",
        routingAktif: true,
        pemetaan: pemetaanTerverifikasi,
      }),
      { aksi: "lewat" },
      host,
    );
  }
});

test("routing: host terverifikasi memetakan landing dan PPDB", () => {
  assert.deepEqual(
    rencanaRewriteDomainKhusus({
      host: "MTSContoh.sch.id:443",
      pathname: "/",
      routingAktif: true,
      pemetaan: pemetaanTerverifikasi,
    }),
    { aksi: "rewrite", tujuan: "/madrasah/mts-contoh" },
  );
  assert.deepEqual(
    rencanaRewriteDomainKhusus({
      host: "mtscontoh.sch.id",
      pathname: "/ppdb",
      routingAktif: true,
      pemetaan: pemetaanTerverifikasi,
    }),
    { aksi: "rewrite", tujuan: "/ppdb/mts-contoh" },
  );
  // Path aplikasi lain tidak dipetakan.
  assert.deepEqual(
    rencanaRewriteDomainKhusus({
      host: "mtscontoh.sch.id",
      pathname: "/login",
      routingAktif: true,
      pemetaan: pemetaanTerverifikasi,
    }),
    { aksi: "lewat" },
  );
});

test("routing: belum terverifikasi/entitlement mati/landing draf/flag mati tidak memetakan", () => {
  const dasar = {
    host: "mtscontoh.sch.id",
    pathname: "/",
    routingAktif: true,
  };
  assert.deepEqual(
    rencanaRewriteDomainKhusus({
      ...dasar,
      pemetaan: { ...pemetaanTerverifikasi, status: "MENUNGGU_DNS" },
    }),
    { aksi: "lewat" },
  );
  assert.deepEqual(
    rencanaRewriteDomainKhusus({
      ...dasar,
      pemetaan: { ...pemetaanTerverifikasi, entitlementAktif: false },
    }),
    { aksi: "lewat" },
  );
  assert.deepEqual(
    rencanaRewriteDomainKhusus({
      ...dasar,
      pemetaan: { ...pemetaanTerverifikasi, landingTerbit: false },
    }),
    { aksi: "lewat" },
  );
  assert.deepEqual(
    rencanaRewriteDomainKhusus({
      ...dasar,
      routingAktif: false,
      pemetaan: pemetaanTerverifikasi,
    }),
    { aksi: "lewat" },
  );
  // Host tak dikenal: tidak membocorkan tenant mana pun.
  assert.deepEqual(
    rencanaRewriteDomainKhusus({ ...dasar, pemetaan: null }),
    { aksi: "lewat" },
  );
});

test("redirect brand lama SIM Madrasah ke SIM Sekolah, path/query utuh", () => {
  assert.equal(
    tujuanRedirectBrandLama("sim-madrasah.my.id", "/", ""),
    "https://simsekolahku.my.id/",
  );
  assert.equal(
    tujuanRedirectBrandLama("www.sim-madrasah.my.id", "/daftar", "?x=1"),
    "https://simsekolahku.my.id/daftar?x=1",
  );
  assert.equal(
    tujuanRedirectBrandLama("app.sim-madrasah.my.id", "/login", "?sukses=halo"),
    "https://app.simsekolahku.my.id/login?sukses=halo",
  );
  assert.equal(
    tujuanRedirectBrandLama("APP.SIM-MADRASAH.MY.ID:443", "/madrasah/madrasah-demo-mts", ""),
    "https://app.simsekolahku.my.id/madrasah/madrasah-demo-mts",
  );
  assert.equal(tujuanRedirectBrandLama("simsekolahku.my.id", "/", ""), null);
  assert.equal(tujuanRedirectBrandLama("app.simsekolahku.my.id", "/login", ""), null);
  assert.equal(tujuanRedirectBrandLama("localhost", "/", ""), null);
});
