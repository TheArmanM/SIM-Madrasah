"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import type { JenisSurat, KondisiAset, SifatSurat } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { catatAudit } from "@/lib/audit";
import { parseTanggal, tanggalHariIni } from "@/lib/kegiatan";
import {
  hitungDenda,
  JENIS_SURAT_LIST,
  KONDISI_LIST,
  nomorSuratKeluar,
  ROLE_TULIS_INVENTARIS_SURAT,
  ROLE_TULIS_PERPUSTAKAAN,
  SIFAT_LIST,
} from "@/lib/fasilitas";

function gagal(path: string, pesan: string): never {
  redirect(`${path}?error=${encodeURIComponent(pesan)}`);
}
function selesai(path: string, pesan: string): never {
  revalidatePath(path);
  redirect(`${path}?sukses=${encodeURIComponent(pesan)}`);
}
function teks(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}
function teksOpsional(fd: FormData, k: string): string | null {
  const v = teks(fd, k);
  return v === "" ? null : v;
}
function intOpsional(fd: FormData, k: string): number | null {
  const v = teks(fd, k);
  if (v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : Number.NaN;
}
function tanggalWajib(fd: FormData, k: string, path: string): Date {
  const d = parseTanggal(teks(fd, k));
  if (!d) gagal(path, "Tanggal tidak valid.");
  return d as Date;
}
function tanggalOpsional(fd: FormData, k: string, path: string): Date | null {
  const v = teks(fd, k);
  if (!v) return null;
  const d = parseTanggal(v);
  if (!d) gagal(path, "Tanggal tidak valid.");
  return d;
}
const unik = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// ---------- Perpustakaan ----------

export async function tambahBuku(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_PERPUSTAKAAN);
  await requireFitur(session.madrasahId, "PERPUSTAKAAN");
  const path = "/perpustakaan";
  const judul = teks(formData, "judul");
  const jumlah = intOpsional(formData, "jumlahEksemplar") ?? 1;
  const tahun = intOpsional(formData, "tahunTerbit");
  if (!judul) gagal(path, "Judul buku wajib diisi.");
  if (Number.isNaN(jumlah) || jumlah < 1) gagal(path, "Jumlah eksemplar minimal 1.");
  if (tahun !== null && (Number.isNaN(tahun) || tahun < 1000 || tahun > 2100)) {
    gagal(path, "Tahun terbit tidak valid.");
  }
  try {
    const dibuat = await prisma.buku.create({
      data: {
        madrasahId: session.madrasahId,
        judul,
        penulis: teksOpsional(formData, "penulis"),
        penerbit: teksOpsional(formData, "penerbit"),
        tahunTerbit: tahun,
        isbn: teksOpsional(formData, "isbn"),
        kategori: teksOpsional(formData, "kategori"),
        jumlahEksemplar: jumlah,
        lokasiRak: teksOpsional(formData, "lokasiRak"),
      },
    });
    await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "BUAT", entitas: "Buku", entitasId: dibuat.id, detail: { judul } });
  } catch (e) {
    if (unik(e)) gagal(path, "ISBN tersebut sudah terdaftar di katalog.");
    throw e;
  }
  selesai(path, `Buku "${judul}" ditambahkan.`);
}

export async function pinjamBuku(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_PERPUSTAKAAN);
  await requireFitur(session.madrasahId, "PERPUSTAKAAN");
  const madrasahId = session.madrasahId;
  const path = "/perpustakaan/peminjaman";
  const bukuId = teks(formData, "bukuId");
  const siswaId = teksOpsional(formData, "siswaId");
  const guruId = teksOpsional(formData, "guruId");
  const tanggalPinjam = tanggalWajib(formData, "tanggalPinjam", path);
  const jatuhTempo = tanggalWajib(formData, "tanggalJatuhTempo", path);
  if (!bukuId) gagal(path, "Pilih buku yang dipinjam.");
  if ((siswaId && guruId) || (!siswaId && !guruId)) {
    gagal(path, "Pilih salah satu peminjam: siswa atau guru.");
  }
  if (jatuhTempo < tanggalPinjam) gagal(path, "Tanggal jatuh tempo tidak boleh sebelum tanggal pinjam.");

  const buku = await prisma.buku.findFirst({ where: { id: bukuId, madrasahId, deletedAt: null } });
  if (!buku) gagal(path, "Buku tidak ditemukan.");
  if (siswaId) {
    const siswa = await prisma.siswa.findFirst({ where: { id: siswaId, madrasahId, deletedAt: null } });
    if (!siswa) gagal(path, "Siswa tidak ditemukan.");
  }
  if (guruId) {
    const guru = await prisma.guru.findFirst({ where: { id: guruId, madrasahId, deletedAt: null } });
    if (!guru) gagal(path, "Guru tidak ditemukan.");
  }
  const aktif = await prisma.peminjamanBuku.count({
    where: { madrasahId, bukuId, tanggalKembali: null },
  });
  if (aktif >= buku!.jumlahEksemplar) {
    gagal(path, `Stok "${buku!.judul}" habis: semua ${buku!.jumlahEksemplar} eksemplar sedang dipinjam.`);
  }
  const dibuat = await prisma.peminjamanBuku.create({
    data: {
      madrasahId, bukuId, siswaId, guruId,
      tanggalPinjam, tanggalJatuhTempo: jatuhTempo,
      catatan: teksOpsional(formData, "catatan"),
    },
  });
  await catatAudit({ madrasahId, userId: session.userId, aksi: "BUAT", entitas: "PeminjamanBuku", entitasId: dibuat.id, detail: { buku: buku!.judul } });
  selesai(path, `Peminjaman "${buku!.judul}" dicatat.`);
}

export async function kembalikanBuku(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_PERPUSTAKAAN);
  await requireFitur(session.madrasahId, "PERPUSTAKAAN");
  const madrasahId = session.madrasahId;
  const path = "/perpustakaan/peminjaman";
  const id = teks(formData, "id");
  const pinjam = await prisma.peminjamanBuku.findFirst({
    where: { id, madrasahId },
    include: { buku: { select: { judul: true } } },
  });
  if (!pinjam) gagal(path, "Data peminjaman tidak ditemukan.");
  if (pinjam!.tanggalKembali) gagal(path, "Buku ini sudah dikembalikan.");
  const kembali = parseTanggal(tanggalHariIni()) as Date;
  const denda = hitungDenda(pinjam!.tanggalJatuhTempo, kembali);
  await prisma.peminjamanBuku.update({
    where: { id },
    data: { tanggalKembali: kembali, status: "DIKEMBALIKAN", denda },
  });
  await catatAudit({ madrasahId, userId: session.userId, aksi: "UBAH", entitas: "PeminjamanBuku", entitasId: id, detail: { aksi: "kembali", denda } });
  selesai(path, denda > 0
    ? `"${pinjam!.buku.judul}" dikembalikan dengan denda Rp${denda.toLocaleString("id-ID")}.`
    : `"${pinjam!.buku.judul}" dikembalikan tepat waktu.`);
}

// ---------- Inventaris ----------

export async function tambahAset(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_INVENTARIS_SURAT);
  await requireFitur(session.madrasahId, "INVENTARIS");
  const path = "/inventaris";
  const kode = teks(formData, "kode");
  const nama = teks(formData, "nama");
  const jumlah = intOpsional(formData, "jumlah") ?? 1;
  const kondisi = teks(formData, "kondisi") as KondisiAset;
  const tahun = intOpsional(formData, "tahunPerolehan");
  if (!kode || !nama) gagal(path, "Kode dan nama aset wajib diisi.");
  if (Number.isNaN(jumlah) || jumlah < 1) gagal(path, "Jumlah aset minimal 1.");
  if (!KONDISI_LIST.includes(kondisi)) gagal(path, "Kondisi aset tidak valid.");
  if (tahun !== null && (Number.isNaN(tahun) || tahun < 1000 || tahun > 2100)) {
    gagal(path, "Tahun perolehan tidak valid.");
  }
  try {
    const dibuat = await prisma.aset.create({
      data: {
        madrasahId: session.madrasahId, kode, nama,
        kategori: teksOpsional(formData, "kategori"),
        jumlah, kondisi,
        lokasi: teksOpsional(formData, "lokasi"),
        tahunPerolehan: tahun,
        sumberDana: teksOpsional(formData, "sumberDana"),
      },
    });
    await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "BUAT", entitas: "Aset", entitasId: dibuat.id, detail: { kode, nama } });
  } catch (e) {
    if (unik(e)) gagal(path, `Kode aset "${kode}" sudah dipakai.`);
    throw e;
  }
  selesai(path, `Aset ${kode} - ${nama} ditambahkan.`);
}

export async function pinjamAset(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_INVENTARIS_SURAT);
  await requireFitur(session.madrasahId, "INVENTARIS");
  const madrasahId = session.madrasahId;
  const path = "/inventaris/peminjaman";
  const asetId = teks(formData, "asetId");
  const peminjamNama = teks(formData, "peminjamNama");
  const guruId = teksOpsional(formData, "guruId");
  const jumlah = intOpsional(formData, "jumlah") ?? 1;
  const tanggalPinjam = tanggalWajib(formData, "tanggalPinjam", path);
  const rencana = tanggalOpsional(formData, "tanggalRencanaKembali", path);
  if (!asetId) gagal(path, "Pilih aset yang dipinjam.");
  if (!peminjamNama) gagal(path, "Nama peminjam wajib diisi.");
  if (Number.isNaN(jumlah) || jumlah < 1) gagal(path, "Jumlah pinjam minimal 1.");
  if (rencana && rencana < tanggalPinjam) gagal(path, "Rencana kembali tidak boleh sebelum tanggal pinjam.");

  const aset = await prisma.aset.findFirst({ where: { id: asetId, madrasahId, deletedAt: null } });
  if (!aset) gagal(path, "Aset tidak ditemukan.");
  if (guruId) {
    const guru = await prisma.guru.findFirst({ where: { id: guruId, madrasahId, deletedAt: null } });
    if (!guru) gagal(path, "Guru tidak ditemukan.");
  }
  const sedang = await prisma.peminjamanAset.aggregate({
    where: { madrasahId, asetId, tanggalKembali: null },
    _sum: { jumlah: true },
  });
  const tersedia = aset!.jumlah - (sedang._sum.jumlah ?? 0);
  if (jumlah > tersedia) {
    gagal(path, `Aset "${aset!.nama}" hanya tersedia ${tersedia} dari ${aset!.jumlah} (sisanya sedang dipinjam).`);
  }
  const dibuat = await prisma.peminjamanAset.create({
    data: {
      madrasahId, asetId, peminjamNama, guruId,
      tanggalPinjam, tanggalRencanaKembali: rencana, jumlah,
      keperluan: teksOpsional(formData, "keperluan"),
    },
  });
  await catatAudit({ madrasahId, userId: session.userId, aksi: "BUAT", entitas: "PeminjamanAset", entitasId: dibuat.id, detail: { aset: aset!.nama, peminjamNama, jumlah } });
  selesai(path, `Peminjaman ${aset!.nama} oleh ${peminjamNama} dicatat.`);
}

export async function kembalikanAset(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_INVENTARIS_SURAT);
  await requireFitur(session.madrasahId, "INVENTARIS");
  const madrasahId = session.madrasahId;
  const path = "/inventaris/peminjaman";
  const id = teks(formData, "id");
  const kondisi = teks(formData, "kondisiKembali") as KondisiAset;
  if (kondisi && !KONDISI_LIST.includes(kondisi)) gagal(path, "Kondisi kembali tidak valid.");
  const pinjam = await prisma.peminjamanAset.findFirst({
    where: { id, madrasahId },
    include: { aset: { select: { nama: true } } },
  });
  if (!pinjam) gagal(path, "Data peminjaman tidak ditemukan.");
  if (pinjam!.tanggalKembali) gagal(path, "Aset ini sudah dikembalikan.");
  await prisma.peminjamanAset.update({
    where: { id },
    data: {
      tanggalKembali: parseTanggal(tanggalHariIni()) as Date,
      kondisiKembali: kondisi || null,
    },
  });
  await catatAudit({ madrasahId, userId: session.userId, aksi: "UBAH", entitas: "PeminjamanAset", entitasId: id, detail: { aksi: "kembali" } });
  selesai(path, `${pinjam!.aset.nama} sudah dikembalikan.`);
}

// ---------- Persuratan ----------

export async function catatSurat(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_INVENTARIS_SURAT);
  await requireFitur(session.madrasahId, "PERSURATAN");
  const madrasahId = session.madrasahId;
  const path = "/persuratan";
  const jenis = teks(formData, "jenis") as JenisSurat;
  const perihal = teks(formData, "perihal");
  const sifat = (teks(formData, "sifat") || "BIASA") as SifatSurat;
  const tanggal = tanggalWajib(formData, "tanggal", path);
  let nomorSurat = teks(formData, "nomorSurat");
  if (!JENIS_SURAT_LIST.includes(jenis)) gagal(path, "Jenis surat tidak valid.");
  if (!SIFAT_LIST.includes(sifat)) gagal(path, "Sifat surat tidak valid.");
  if (!perihal) gagal(path, "Perihal surat wajib diisi.");
  if (jenis === "MASUK" && !nomorSurat) gagal(path, "Nomor surat masuk wajib diisi sesuai surat aslinya.");

  const dataDasar = {
    madrasahId, jenis, tanggal, perihal, sifat,
    pengirim: jenis === "MASUK" ? teksOpsional(formData, "pengirim") : null,
    tujuan: jenis === "KELUAR" ? teksOpsional(formData, "tujuan") : null,
    ringkasan: teksOpsional(formData, "ringkasan"),
    dicatatOlehId: session.userId,
  };

  if (nomorSurat) {
    try {
      const dibuat = await prisma.surat.create({ data: { ...dataDasar, nomorSurat } });
      await catatAudit({ madrasahId, userId: session.userId, aksi: "BUAT", entitas: "Surat", entitasId: dibuat.id, detail: { jenis, nomorSurat, perihal } });
    } catch (e) {
      if (unik(e)) gagal(path, `Nomor ${nomorSurat} sudah tercatat untuk surat ${jenis === "MASUK" ? "masuk" : "keluar"}.`);
      throw e;
    }
    selesai(path, `Surat ${jenis === "MASUK" ? "masuk" : "keluar"} ${nomorSurat} dicatat.`);
  }

  // Surat keluar tanpa nomor: nomor otomatis dengan retry saat tabrakan.
  const madrasah = await prisma.madrasah.findUnique({
    where: { id: madrasahId },
    select: { slug: true },
  });
  const slug = madrasah?.slug ?? "madrasah";
  for (let percobaan = 0; percobaan < 10; percobaan++) {
    const jumlahKeluar = await prisma.surat.count({
      where: { madrasahId, jenis: "KELUAR" },
    });
    nomorSurat = nomorSuratKeluar(jumlahKeluar + 1 + percobaan, slug, tanggal);
    try {
      const dibuat = await prisma.surat.create({ data: { ...dataDasar, nomorSurat } });
      await catatAudit({ madrasahId, userId: session.userId, aksi: "BUAT", entitas: "Surat", entitasId: dibuat.id, detail: { jenis, nomorSurat, perihal } });
      selesai(path, `Surat keluar ${nomorSurat} dicatat.`);
    } catch (e) {
      if (!unik(e)) throw e;
    }
  }
  gagal(path, "Gagal membuat nomor surat otomatis, coba lagi atau isi nomor manual.");
}

// ---------- Tahap akhir: edit & hapus buku/aset ----------

function konfirmasiHapusFasilitas(fd: FormData, path: string): void {
  if (fd.get("konfirmasi") !== "on") {
    gagal(path, "Centang konfirmasi terlebih dahulu untuk menghapus data.");
  }
}

export async function ubahBuku(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_PERPUSTAKAAN);
  await requireFitur(session.madrasahId, "PERPUSTAKAAN");
  const path = "/perpustakaan";
  const judul = teks(formData, "judul");
  const jumlah = intOpsional(formData, "jumlahEksemplar") ?? 1;
  const tahun = intOpsional(formData, "tahunTerbit");
  if (!judul) gagal(path, "Judul buku wajib diisi.");
  if (Number.isNaN(jumlah) || jumlah < 1) gagal(path, "Jumlah eksemplar minimal 1.");
  if (tahun !== null && (Number.isNaN(tahun) || tahun < 1000 || tahun > 2100)) {
    gagal(path, "Tahun terbit tidak valid.");
  }
  const buku = await prisma.buku.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!buku) gagal(path, "Buku tidak ditemukan.");
  const dipinjam = await prisma.peminjamanBuku.count({
    where: { madrasahId: session.madrasahId, bukuId: buku.id, tanggalKembali: null },
  });
  if (jumlah < dipinjam) {
    gagal(path, `Jumlah eksemplar tidak boleh kurang dari yang sedang dipinjam (${dipinjam}).`);
  }
  try {
    await prisma.buku.update({
      where: { id: buku.id },
      data: {
        judul,
        penulis: teksOpsional(formData, "penulis"),
        penerbit: teksOpsional(formData, "penerbit"),
        tahunTerbit: tahun,
        isbn: teksOpsional(formData, "isbn"),
        kategori: teksOpsional(formData, "kategori"),
        jumlahEksemplar: jumlah,
        lokasiRak: teksOpsional(formData, "lokasiRak"),
      },
    });
  } catch (e) {
    if (unik(e)) gagal(path, "ISBN tersebut sudah terdaftar di katalog.");
    throw e;
  }
  await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "UBAH", entitas: "Buku", entitasId: buku.id, detail: { judul } });
  selesai(path, `Buku "${judul}" diperbarui.`);
}

export async function hapusBuku(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_PERPUSTAKAAN);
  await requireFitur(session.madrasahId, "PERPUSTAKAAN");
  const path = "/perpustakaan";
  konfirmasiHapusFasilitas(formData, path);
  const buku = await prisma.buku.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!buku) gagal(path, "Buku tidak ditemukan.");
  const dipinjam = await prisma.peminjamanBuku.count({
    where: { madrasahId: session.madrasahId, bukuId: buku.id, tanggalKembali: null },
  });
  if (dipinjam > 0) {
    gagal(path, `Buku "${buku.judul}" masih dipinjam (${dipinjam} eksemplar). Kembalikan dulu sebelum menghapus.`);
  }
  await prisma.buku.update({ where: { id: buku.id }, data: { deletedAt: new Date() } });
  await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "HAPUS", entitas: "Buku", entitasId: buku.id, detail: { judul: buku.judul } });
  selesai(path, `Buku "${buku.judul}" dihapus dari katalog.`);
}

export async function ubahAset(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_INVENTARIS_SURAT);
  await requireFitur(session.madrasahId, "INVENTARIS");
  const path = "/inventaris";
  const kode = teks(formData, "kode");
  const nama = teks(formData, "nama");
  const jumlah = intOpsional(formData, "jumlah") ?? 1;
  const tahun = intOpsional(formData, "tahunPerolehan");
  const kondisi = teks(formData, "kondisi") as KondisiAset;
  if (!kode || !nama) gagal(path, "Kode dan nama aset wajib diisi.");
  if (Number.isNaN(jumlah) || jumlah < 1) gagal(path, "Jumlah aset minimal 1.");
  if (!KONDISI_LIST.includes(kondisi)) gagal(path, "Kondisi aset tidak valid.");
  const aset = await prisma.aset.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!aset) gagal(path, "Aset tidak ditemukan.");
  const dipinjam = await prisma.peminjamanAset.aggregate({
    where: { madrasahId: session.madrasahId, asetId: aset.id, tanggalKembali: null },
    _sum: { jumlah: true },
  });
  const sedangDipinjam = dipinjam._sum.jumlah ?? 0;
  if (jumlah < sedangDipinjam) {
    gagal(path, `Jumlah aset tidak boleh kurang dari yang sedang dipinjam (${sedangDipinjam}).`);
  }
  try {
    await prisma.aset.update({
      where: { id: aset.id },
      data: {
        kode, nama,
        kategori: teksOpsional(formData, "kategori"),
        jumlah, kondisi,
        lokasi: teksOpsional(formData, "lokasi"),
        tahunPerolehan: tahun !== null && !Number.isNaN(tahun) ? tahun : null,
        sumberDana: teksOpsional(formData, "sumberDana"),
      },
    });
  } catch (e) {
    if (unik(e)) gagal(path, `Kode aset ${kode} sudah dipakai.`);
    throw e;
  }
  await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "UBAH", entitas: "Aset", entitasId: aset.id, detail: { kode, nama } });
  selesai(path, `Aset ${nama} diperbarui.`);
}

export async function hapusAset(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_INVENTARIS_SURAT);
  await requireFitur(session.madrasahId, "INVENTARIS");
  const path = "/inventaris";
  konfirmasiHapusFasilitas(formData, path);
  const aset = await prisma.aset.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!aset) gagal(path, "Aset tidak ditemukan.");
  const dipinjam = await prisma.peminjamanAset.count({
    where: { madrasahId: session.madrasahId, asetId: aset.id, tanggalKembali: null },
  });
  if (dipinjam > 0) {
    gagal(path, `Aset ${aset.nama} masih dipinjam. Kembalikan dulu sebelum menghapus.`);
  }
  await prisma.aset.update({ where: { id: aset.id }, data: { deletedAt: new Date() } });
  await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "HAPUS", entitas: "Aset", entitasId: aset.id, detail: { kode: aset.kode, nama: aset.nama } });
  selesai(path, `Aset ${aset.nama} dihapus dari inventaris.`);
}
