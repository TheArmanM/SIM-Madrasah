import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/**
 * Menu per role didefinisikan di layout (server component), jadi tes ini
 * memeriksa definisi MENU_PER_ROLE di sumbernya: tiap role hanya melihat
 * menu pekerjaannya dan Setup Awal tidak pernah tampil di menu tenant.
 */
const layout = readFileSync(
  new URL("../src/app/(app)/layout.tsx", import.meta.url),
  "utf8",
);
const awal = layout.indexOf("const MENU_PER_ROLE");
const akhir = layout.indexOf("const GRUP_PORTAL");
assert.ok(awal >= 0 && akhir > awal, "MENU_PER_ROLE tidak ditemukan");
const blokMenu = layout.slice(awal, akhir);

function bagianRole(role: string, roleBerikutnya?: string): string {
  const mulai = blokMenu.indexOf(`  ${role}: [`);
  assert.ok(mulai >= 0, `menu ${role} tidak ditemukan`);
  const selesai = roleBerikutnya
    ? blokMenu.indexOf(`  ${roleBerikutnya}: [`, mulai)
    : blokMenu.length;
  return blokMenu.slice(mulai, selesai);
}

const admin = bagianRole("ADMIN_MADRASAH", "KEPALA_MADRASAH");
const kepala = bagianRole("KEPALA_MADRASAH", "GURU");
const guru = bagianRole("GURU", "TATA_USAHA");
const tu = bagianRole("TATA_USAHA", "BENDAHARA");
const bendahara = bagianRole("BENDAHARA", "PUSTAKAWAN");
const pustakawan = bagianRole("PUSTAKAWAN");

test("setup awal tidak tampil di menu tenant mana pun", () => {
  assert.ok(!blokMenu.includes("/setup-awal"));
});

test("admin: grup jelas + impor data", () => {
  for (const grup of ["Utama", "Data & Akademik", "Layanan", "Pengaturan"]) {
    assert.ok(admin.includes(`judul: "${grup}"`), grup);
  }
  assert.ok(admin.includes('href: "/impor-data"'));
  assert.ok(admin.includes('href: "/pengguna"'));
  assert.ok(admin.includes('href: "/master/tahun-ajaran"'));
});

test("kepala: dashboard keputusan tanpa master detail/setup/pengguna", () => {
  assert.ok(kepala.includes("Dashboard Keputusan"));
  for (const terlarang of [
    "/master/",
    "/pengguna",
    "/setup-awal",
    "/impor-data",
    "/jadwal",
    "/absensi",
    "/nilai",
  ]) {
    assert.ok(!kepala.includes(terlarang), terlarang);
  }
  for (const wajib of ["/laporan", "/ppdb", "/keuangan", "/landing", "/privasi-data", "/audit"]) {
    assert.ok(kepala.includes(wajib), wajib);
  }
});

test("guru: kelas saya tanpa keuangan/ppdb/master/pengguna/fasilitas", () => {
  assert.ok(guru.includes('href: "/kelas-saya"'));
  for (const terlarang of [
    "/keuangan",
    "/ppdb",
    "/master/",
    "/pengguna",
    "/setup-awal",
    "/perpustakaan",
    "/inventaris",
    "/persuratan",
    "/berkas",
  ]) {
    assert.ok(!guru.includes(terlarang), terlarang);
  }
});

test("tu, bendahara, pustakawan ramping sesuai tugas", () => {
  assert.ok(tu.includes('href: "/ppdb"'));
  assert.ok(!tu.includes("/keuangan"));
  assert.ok(!tu.includes("/pengguna"));
  assert.ok(bendahara.includes('href: "/keuangan/pembayaran"'));
  assert.ok(!bendahara.includes("/master/"));
  assert.ok(!bendahara.includes("/ppdb"));
  assert.ok(pustakawan.includes('href: "/perpustakaan"'));
  assert.ok(pustakawan.includes('href: "/inventaris"'));
  assert.ok(!pustakawan.includes("/keuangan"));
  assert.ok(!pustakawan.includes("/master/"));
});
