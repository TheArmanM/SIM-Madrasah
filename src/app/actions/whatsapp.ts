"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { JenisNotifikasiWhatsApp } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { catatAudit } from "@/lib/audit";
import { parseTanggal } from "@/lib/kegiatan";
import {
  JENIS_WA_LABEL,
  JENIS_WA_LIST,
  ROLE_KELOLA_WHATSAPP,
  normalisasiNomorWhatsApp,
  validasiTemplateWhatsApp,
} from "@/lib/whatsapp";
import {
  buatAntreanAbsensiAlpa,
  buatAntreanPengumuman,
  buatAntreanPpdbDiterima,
  buatAntreanSppPerKelas,
  buatAntreanSppTagihan,
  tandaiAntreanWhatsApp,
  type HasilBuatAntrean,
} from "@/lib/antrean-whatsapp";

// Aksi Notifikasi WhatsApp tanpa API: membuat antrean dan menandai
// terkirim/gagal manual. Pengiriman dilakukan petugas lewat tautan
// wa.me di halaman antrean. Operator bantuan tidak mengelola antrean.

const PATH = "/notifikasi-whatsapp";

function gagal(pesan: string): never {
  redirect(`${PATH}?error=${encodeURIComponent(pesan)}`);
}
function selesai(pesan: string): never {
  revalidatePath(PATH);
  redirect(`${PATH}?sukses=${encodeURIComponent(pesan)}`);
}
function teks(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}
function teksOpsional(fd: FormData, k: string): string | null {
  const v = teks(fd, k);
  return v === "" ? null : v;
}

async function sesiKelola() {
  const session = await requireRole(ROLE_KELOLA_WHATSAPP, {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "NOTIFIKASI_WHATSAPP");
  return session;
}

function ringkasHasil(label: string, hasil: HasilBuatAntrean): string {
  const bagian = [`${label}: ${hasil.dibuat} antrean dibuat`];
  if (hasil.duplikat > 0) {
    bagian.push(`${hasil.duplikat} dilewati (antrean menunggu yang sama sudah ada)`);
  }
  if (hasil.tanpaNomor.length > 0) {
    const nama = hasil.tanpaNomor.slice(0, 5).join(", ");
    bagian.push(
      `${hasil.tanpaNomor.length} tanpa nomor WhatsApp valid (${nama}${hasil.tanpaNomor.length > 5 ? ", ..." : ""})`,
    );
  }
  return `${bagian.join("; ")}.`;
}

export async function buatPengingatSppPerKelas(formData: FormData): Promise<void> {
  const session = await sesiKelola();
  const rombelId = teks(formData, "rombelId");
  if (!rombelId) gagal("Pilih kelas/rombel terlebih dahulu.");
  const hasil = await buatAntreanSppPerKelas(prisma, {
    madrasahId: session.madrasahId,
    rombelId,
    periodeLabel: teksOpsional(formData, "periodeLabel"),
    dibuatOlehId: session.userId,
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "BUAT_ANTREAN_WHATSAPP",
    entitas: "AntreanNotifikasiWhatsApp",
    detail: { jenis: "TAGIHAN_SPP", rombelId, ...hasil, tanpaNomor: hasil.tanpaNomor.length },
  });
  selesai(ringkasHasil("Pengingat SPP per kelas", hasil));
}

export async function buatPengingatSppTagihan(formData: FormData): Promise<void> {
  const session = await sesiKelola();
  const tagihanId = teks(formData, "tagihanId");
  if (!tagihanId) gagal("Pilih tagihan terlebih dahulu.");
  const hasil = await buatAntreanSppTagihan(prisma, {
    madrasahId: session.madrasahId,
    tagihanId,
    dibuatOlehId: session.userId,
  });
  if (hasil.dibuat === 0 && hasil.duplikat === 0 && hasil.tanpaNomor.length === 0) {
    gagal("Tagihan tidak ditemukan atau sudah lunas/dibatalkan.");
  }
  selesai(ringkasHasil("Pengingat SPP", hasil));
}

export async function buatAntreanDariPengumuman(formData: FormData): Promise<void> {
  const session = await sesiKelola();
  const pengumumanId = teks(formData, "pengumumanId");
  if (!pengumumanId) gagal("Pilih pengumuman terlebih dahulu.");
  const hasil = await buatAntreanPengumuman(prisma, {
    madrasahId: session.madrasahId,
    pengumumanId,
    rombelId: teksOpsional(formData, "rombelId"),
    dibuatOlehId: session.userId,
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "BUAT_ANTREAN_WHATSAPP",
    entitas: "AntreanNotifikasiWhatsApp",
    detail: { jenis: "PENGUMUMAN", pengumumanId, dibuat: hasil.dibuat, duplikat: hasil.duplikat, tanpaNomor: hasil.tanpaNomor.length },
  });
  selesai(ringkasHasil("Antrean pengumuman WhatsApp", hasil));
}

export async function buatAntreanDariPpdb(formData: FormData): Promise<void> {
  const session = await sesiKelola();
  const pendaftarId = teks(formData, "pendaftarId");
  if (!pendaftarId) gagal("Pilih pendaftar PPDB yang diterima terlebih dahulu.");
  const hasil = await buatAntreanPpdbDiterima(prisma, {
    madrasahId: session.madrasahId,
    pendaftarId,
    dibuatOlehId: session.userId,
  });
  if (hasil.dibuat === 0 && hasil.duplikat === 0 && hasil.tanpaNomor.length === 0) {
    gagal("Pendaftar tidak ditemukan atau belum berstatus Diterima/Daftar Ulang.");
  }
  selesai(ringkasHasil("Antrean PPDB diterima", hasil));
}

export async function buatAntreanDariAbsensiAlpa(formData: FormData): Promise<void> {
  const session = await sesiKelola();
  const tanggal = parseTanggal(teks(formData, "tanggal"));
  if (!tanggal) gagal("Tanggal absensi tidak valid.");
  const hasil = await buatAntreanAbsensiAlpa(prisma, {
    madrasahId: session.madrasahId,
    tanggal,
    rombelId: teksOpsional(formData, "rombelId"),
    dibuatOlehId: session.userId,
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "BUAT_ANTREAN_WHATSAPP",
    entitas: "AntreanNotifikasiWhatsApp",
    detail: { jenis: "ABSENSI_ALPA", tanggal: teks(formData, "tanggal"), dibuat: hasil.dibuat, duplikat: hasil.duplikat, tanpaNomor: hasil.tanpaNomor.length },
  });
  selesai(ringkasHasil("Antrean absensi alpa", hasil));
}

export async function tandaiAntreanTerkirim(formData: FormData): Promise<void> {
  const session = await sesiKelola();
  const antreanId = teks(formData, "antreanId");
  const ok = await tandaiAntreanWhatsApp(prisma, {
    madrasahId: session.madrasahId,
    antreanId,
    status: "TERKIRIM",
    ditandaiOlehId: session.userId,
  });
  if (!ok) gagal("Antrean tidak ditemukan di madrasah ini.");
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "TANDAI_WHATSAPP_TERKIRIM",
    entitas: "AntreanNotifikasiWhatsApp",
    entitasId: antreanId,
  });
  selesai("Antrean ditandai terkirim.");
}

export async function tandaiAntreanGagal(formData: FormData): Promise<void> {
  const session = await sesiKelola();
  const antreanId = teks(formData, "antreanId");
  const catatan = teks(formData, "catatanGagal");
  if (!catatan) gagal("Catatan gagal wajib diisi, contoh: nomor tidak terdaftar di WhatsApp.");
  const ok = await tandaiAntreanWhatsApp(prisma, {
    madrasahId: session.madrasahId,
    antreanId,
    status: "GAGAL",
    ditandaiOlehId: session.userId,
    catatanGagal: catatan.slice(0, 300),
  });
  if (!ok) gagal("Antrean tidak ditemukan di madrasah ini.");
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "TANDAI_WHATSAPP_GAGAL",
    entitas: "AntreanNotifikasiWhatsApp",
    entitasId: antreanId,
    detail: { catatanGagal: catatan.slice(0, 300) },
  });
  selesai("Antrean ditandai gagal dengan catatan.");
}

/** Template hanya diedit Admin Madrasah tenant. */
export async function simpanTemplateWhatsApp(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], { larangBantuan: true });
  await requireFitur(session.madrasahId, "NOTIFIKASI_WHATSAPP");
  const jenis = teks(formData, "jenis") as JenisNotifikasiWhatsApp;
  const isi = teks(formData, "isi");
  if (!JENIS_WA_LIST.includes(jenis)) gagal("Jenis template tidak valid.");
  const validasi = validasiTemplateWhatsApp(isi);
  if (!validasi.ok) gagal(validasi.pesan ?? "Template tidak valid.");
  await prisma.templatePesanWhatsApp.upsert({
    where: { madrasahId_jenis: { madrasahId: session.madrasahId, jenis } },
    update: { isi, diubahOlehId: session.userId },
    create: {
      madrasahId: session.madrasahId,
      jenis,
      isi,
      diubahOlehId: session.userId,
    },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "UBAH_TEMPLATE_WHATSAPP",
    entitas: "TemplatePesanWhatsApp",
    detail: { jenis },
  });
  selesai(`Template ${JENIS_WA_LABEL[jenis]} disimpan. Antrean baru memakai template ini.`);
}

/**
 * Edit sederhana nomor WhatsApp siswa + wali pertamanya dari halaman
 * antrean (juga tersedia di Data Siswa). Nomor divalidasi dan
 * disimpan ternormalisasi format 628...
 */
export async function simpanNomorWhatsAppSiswa(formData: FormData): Promise<void> {
  const session = await requireRole(
    ["ADMIN_MADRASAH", "TATA_USAHA", "BENDAHARA"],
    { larangBantuan: true },
  );
  await requireFitur(session.madrasahId, "NOTIFIKASI_WHATSAPP");
  const siswaId = teks(formData, "siswaId");
  const siswa = await prisma.siswa.findFirst({
    where: { id: siswaId, madrasahId: session.madrasahId, deletedAt: null },
    include: {
      waliMurid: {
        where: { deletedAt: null },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });
  if (!siswa) gagal("Siswa tidak ditemukan di madrasah ini.");

  const mentahSiswa = teks(formData, "noWhatsAppSiswa");
  const mentahWali = teks(formData, "noWhatsAppWali");
  const namaWali = teks(formData, "namaWali");
  const nomorSiswa = mentahSiswa ? normalisasiNomorWhatsApp(mentahSiswa) : null;
  const nomorWali = mentahWali ? normalisasiNomorWhatsApp(mentahWali) : null;
  if (mentahSiswa && !nomorSiswa) {
    gagal("Nomor WhatsApp siswa tidak valid. Gunakan format 08... atau +62 8...");
  }
  if (mentahWali && !nomorWali) {
    gagal("Nomor WhatsApp wali tidak valid. Gunakan format 08... atau +62 8...");
  }

  await prisma.$transaction(async (tx) => {
    await tx.siswa.update({
      where: { id: siswa.id },
      data: { noWhatsApp: nomorSiswa },
    });
    const wali = siswa.waliMurid[0];
    if (wali) {
      await tx.waliMurid.update({
        where: { id: wali.id },
        data: {
          noWhatsApp: nomorWali,
          ...(namaWali ? { nama: namaWali } : {}),
        },
      });
    } else if (namaWali || nomorWali) {
      await tx.waliMurid.create({
        data: {
          madrasahId: session.madrasahId,
          siswaId: siswa.id,
          nama: namaWali || `Wali ${siswa.nama}`,
          noWhatsApp: nomorWali,
          telepon: nomorWali,
        },
      });
    }
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "UBAH_NOMOR_WHATSAPP",
    entitas: "Siswa",
    entitasId: siswa.id,
    detail: { adaNomorSiswa: Boolean(nomorSiswa), adaNomorWali: Boolean(nomorWali) },
  });
  selesai(`Nomor WhatsApp ${siswa.nama} dan walinya disimpan.`);
}
