"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { KategoriBerkas } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur, tenantPunyaFitur } from "@/lib/fitur";
import { catatAudit } from "@/lib/audit";
import {
  TEMPLATE_LANDING_LIST,
  WARNA_AKSEN_LIST,
  tautanPetaAman,
  transisiLanding,
} from "@/lib/landing-madrasah";
import { penyimpananBerkas } from "@/lib/storage-berkas";

const PATH = "/landing";

function gagal(pesan: string): never {
  redirect(`${PATH}?error=${encodeURIComponent(pesan)}`);
}
function selesai(pesan: string): never {
  revalidatePath(PATH);
  redirect(`${PATH}?sukses=${encodeURIComponent(pesan)}`);
}
function teks(fd: FormData, k: string, maks = 4000): string | null {
  const v = String(fd.get(k) ?? "").trim().slice(0, maks);
  return v === "" ? null : v;
}

async function ambilAtauBuatLanding(madrasahId: string) {
  return prisma.landingMadrasah.upsert({
    where: { madrasahId },
    update: {},
    create: { madrasahId },
  });
}

/**
 * Setelah isi/aset diubah Admin, status kembali ke DRAF (termasuk dari
 * TERBIT) agar perubahan melewati persetujuan Kepala lagi sebelum
 * tampil publik. Halaman publik langsung tertutup sampai disetujui.
 */
async function tandaiDraf(madrasahId: string) {
  await prisma.landingMadrasah.update({
    where: { madrasahId },
    data: { status: "DRAF", diajukanAt: null, diajukanOlehId: null },
  });
}

/** Admin Madrasah mengedit draf landing. Operator tidak mengubah isi. */
export async function simpanDrafLanding(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "LANDING_PAGE_MADRASAH");
  const landing = await ambilAtauBuatLanding(session.madrasahId);
  if (!transisiLanding(landing.status, "EDIT", session.role)) {
    gagal("Anda tidak berhak mengedit landing page.");
  }

  const warnaAksen = String(formData.get("warnaAksen") ?? "EMERALD");
  if (!WARNA_AKSEN_LIST.some((w) => w.kode === warnaAksen)) {
    gagal("Pilihan warna aksen tidak valid.");
  }
  const template = String(formData.get("template") ?? "STANDAR");
  if (!TEMPLATE_LANDING_LIST.some((t) => t.kode === template)) {
    gagal("Pilihan template landing tidak valid.");
  }
  const tautanMentah = teks(formData, "tautanPeta", 500);
  const tautanPeta = tautanMentah ? tautanPetaAman(tautanMentah) : null;
  if (tautanMentah && !tautanPeta) {
    gagal("Tautan peta harus berupa alamat https yang valid.");
  }

  await prisma.landingMadrasah.update({
    where: { madrasahId: session.madrasahId },
    data: {
      status: "DRAF",
      diajukanAt: null,
      diajukanOlehId: null,
      warnaAksen,
      template,
      sambutanKepala: teks(formData, "sambutanKepala"),
      namaKepala: teks(formData, "namaKepala", 200),
      profil: teks(formData, "profil"),
      visi: teks(formData, "visi", 1000),
      misi: teks(formData, "misi"),
      program: teks(formData, "program"),
      fasilitas: teks(formData, "fasilitas"),
      kontak: teks(formData, "kontak", 500),
      alamat: teks(formData, "alamat", 500),
      tautanPeta,
      beritaJudul: teks(formData, "beritaJudul", 200),
      beritaIsi: teks(formData, "beritaIsi"),
    },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "EDIT_DRAF_LANDING",
    entitas: "LandingMadrasah",
    entitasId: landing.id,
    detail: { statusSebelum: landing.status },
  });
  selesai(
    landing.status === "TERBIT"
      ? "Draf disimpan. Landing yang terbit diturunkan menjadi draf dan harus diajukan + disetujui Kepala lagi sebelum tampil publik."
      : "Draf landing page disimpan.",
  );
}

/** Admin mengajukan publikasi ke Kepala Madrasah. */
export async function ajukanLanding(): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "LANDING_PAGE_MADRASAH");
  const landing = await ambilAtauBuatLanding(session.madrasahId);
  const statusBaru = transisiLanding(landing.status, "AJUKAN", session.role);
  if (!statusBaru) {
    gagal("Landing hanya dapat diajukan dari status draf.");
  }
  if (!landing.profil && !landing.sambutanKepala) {
    gagal("Isi profil atau sambutan kepala terlebih dahulu sebelum mengajukan.");
  }
  await prisma.landingMadrasah.update({
    where: { madrasahId: session.madrasahId },
    data: {
      status: statusBaru,
      diajukanAt: new Date(),
      diajukanOlehId: session.userId,
      catatanPenolakan: null,
    },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "AJUKAN_LANDING",
    entitas: "LandingMadrasah",
    entitasId: landing.id,
  });
  selesai("Landing page diajukan. Kepala Madrasah dapat menyetujui atau menolaknya dari halaman ini.");
}

/** Kepala Madrasah menyetujui publikasi landing. */
export async function setujuiLanding(): Promise<void> {
  const session = await requireRole(["KEPALA_MADRASAH"], {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "LANDING_PAGE_MADRASAH");
  const landing = await prisma.landingMadrasah.findUnique({
    where: { madrasahId: session.madrasahId },
  });
  if (!landing) gagal("Landing page belum dibuat Admin Madrasah.");
  const statusBaru = transisiLanding(landing.status, "SETUJUI", session.role);
  if (!statusBaru) {
    gagal("Landing hanya dapat disetujui saat menunggu persetujuan.");
  }
  const madrasah = await prisma.madrasah.findUnique({
    where: { id: session.madrasahId },
    select: { slug: true },
  });
  await prisma.landingMadrasah.update({
    where: { madrasahId: session.madrasahId },
    data: {
      status: statusBaru,
      disetujuiAt: new Date(),
      disetujuiOlehId: session.userId,
      diterbitkanAt: new Date(),
      catatanPenolakan: null,
    },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "SETUJUI_LANDING",
    entitas: "LandingMadrasah",
    entitasId: landing.id,
  });
  revalidatePath(`/madrasah/${madrasah?.slug ?? ""}`);
  selesai("Landing page disetujui dan kini terbit untuk publik.");
}

/** Kepala Madrasah menolak publikasi dengan catatan untuk Admin. */
export async function tolakLanding(formData: FormData): Promise<void> {
  const session = await requireRole(["KEPALA_MADRASAH"], {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "LANDING_PAGE_MADRASAH");
  const landing = await prisma.landingMadrasah.findUnique({
    where: { madrasahId: session.madrasahId },
  });
  if (!landing) gagal("Landing page belum dibuat Admin Madrasah.");
  const statusBaru = transisiLanding(landing.status, "TOLAK", session.role);
  if (!statusBaru) {
    gagal("Landing hanya dapat ditolak saat menunggu persetujuan.");
  }
  await prisma.landingMadrasah.update({
    where: { madrasahId: session.madrasahId },
    data: {
      status: statusBaru,
      catatanPenolakan: teks(formData, "catatanPenolakan", 1000),
      diajukanAt: null,
      diajukanOlehId: null,
    },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "TOLAK_LANDING",
    entitas: "LandingMadrasah",
    entitasId: landing.id,
  });
  selesai("Pengajuan landing ditolak dan kembali menjadi draf.");
}

/** Turunkan landing terbit menjadi draf (Admin atau Kepala). */
export async function turunkanLanding(): Promise<void> {
  const session = await requireRole(
    ["ADMIN_MADRASAH", "KEPALA_MADRASAH"],
    { larangBantuan: true },
  );
  await requireFitur(session.madrasahId, "LANDING_PAGE_MADRASAH");
  const landing = await prisma.landingMadrasah.findUnique({
    where: { madrasahId: session.madrasahId },
  });
  if (!landing) gagal("Landing page belum dibuat.");
  const statusBaru = transisiLanding(landing.status, "TURUNKAN", session.role);
  if (!statusBaru) gagal("Landing tidak sedang terbit.");
  await prisma.landingMadrasah.update({
    where: { madrasahId: session.madrasahId },
    data: { status: statusBaru },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "TURUNKAN_LANDING",
    entitas: "LandingMadrasah",
    entitasId: landing.id,
  });
  selesai("Landing page diturunkan menjadi draf dan tidak lagi tampil publik.");
}

// --- Aset landing: logo, hero, galeri (berkas publik) ---

type JenisAset = "logo" | "hero" | "galeri";
const KATEGORI_ASET: Record<JenisAset, KategoriBerkas> = {
  logo: "LOGO",
  hero: "HERO",
  galeri: "GALERI",
};

function jenisAset(fd: FormData): JenisAset {
  const v = String(fd.get("jenis") ?? "");
  if (v !== "logo" && v !== "hero" && v !== "galeri") {
    gagal("Jenis aset landing tidak valid.");
  }
  return v as JenisAset;
}

async function pasangAset(
  madrasahId: string,
  jenis: JenisAset,
  berkasId: string,
  keterangan: string | null,
) {
  const landing = await ambilAtauBuatLanding(madrasahId);
  await prisma.$transaction(async (tx) => {
    // Aset terpasang ditandai publik; akses publiknya tetap menunggu
    // status landing TERBIT (dicek di rute berkas).
    await tx.berkas.update({
      where: { id: berkasId },
      data: { visibilitas: "PUBLIK", kategori: KATEGORI_ASET[jenis] },
    });
    if (jenis === "galeri") {
      const terakhir = await tx.landingGaleri.aggregate({
        where: { landingMadrasahId: landing.id },
        _max: { urutan: true },
      });
      await tx.landingGaleri.upsert({
        where: {
          landingMadrasahId_berkasId: {
            landingMadrasahId: landing.id,
            berkasId,
          },
        },
        update: { keterangan },
        create: {
          landingMadrasahId: landing.id,
          berkasId,
          urutan: (terakhir._max.urutan ?? 0) + 1,
          keterangan,
        },
      });
    } else {
      const kolom = jenis === "logo" ? "logoBerkasId" : "heroBerkasId";
      const lamaId = landing[kolom];
      await tx.landingMadrasah.update({
        where: { id: landing.id },
        data: { [kolom]: berkasId },
      });
      // Aset lama yang tidak dipakai lagi kembali privat.
      if (lamaId && lamaId !== berkasId) {
        const masihDipakai = await tx.landingGaleri.count({
          where: { berkasId: lamaId },
        });
        const kolomLain =
          jenis === "logo" ? landing.heroBerkasId : landing.logoBerkasId;
        if (masihDipakai === 0 && kolomLain !== lamaId) {
          await tx.berkas.updateMany({
            where: { id: lamaId, madrasahId },
            data: { visibilitas: "PRIVAT" },
          });
        }
      }
    }
  });
  await tandaiDraf(madrasahId);
}

/** Unggah gambar baru langsung sebagai logo/hero/galeri landing. */
export async function unggahAsetLanding(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "LANDING_PAGE_MADRASAH");
  if (!(await tenantPunyaFitur(session.madrasahId, "UPLOAD_BERKAS"))) {
    gagal("Fitur Upload Berkas & Foto belum aktif untuk madrasah ini.");
  }
  const jenis = jenisAset(formData);
  const file = formData.get("berkas");
  if (!(file instanceof File) || file.size === 0) {
    gagal("Pilih gambar yang akan diunggah.");
  }
  const hasil = await penyimpananBerkas.simpan({
    madrasahId: session.madrasahId,
    diunggahOlehId: session.userId,
    kategori: KATEGORI_ASET[jenis],
    file: file as File,
    keterangan: teks(formData, "keterangan", 300),
    visibilitasDiminta: "PUBLIK",
  });
  if (!hasil.ok) gagal(hasil.pesan);
  await pasangAset(
    session.madrasahId,
    jenis,
    hasil.berkas.id,
    teks(formData, "keterangan", 300),
  );
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "PASANG_ASET_LANDING",
    entitas: "Berkas",
    entitasId: hasil.berkas.id,
    detail: { jenis },
  });
  selesai(
    `${jenis === "galeri" ? "Foto galeri" : jenis === "logo" ? "Logo" : "Foto hero"} terpasang. Status landing menjadi draf; ajukan dan minta persetujuan Kepala untuk menerbitkan.`,
  );
}

/** Pasang berkas gambar yang sudah ada sebagai logo/hero/galeri. */
export async function pilihAsetLanding(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "LANDING_PAGE_MADRASAH");
  const jenis = jenisAset(formData);
  const berkasId = String(formData.get("berkasId") ?? "");
  const berkas = await prisma.berkas.findFirst({
    where: {
      id: berkasId,
      madrasahId: session.madrasahId,
      deletedAt: null,
      mimeType: { startsWith: "image/" },
    },
    select: { id: true },
  });
  if (!berkas) gagal("Berkas gambar tidak ditemukan di madrasah ini.");
  await pasangAset(
    session.madrasahId,
    jenis,
    berkas.id,
    teks(formData, "keterangan", 300),
  );
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "PASANG_ASET_LANDING",
    entitas: "Berkas",
    entitasId: berkas.id,
    detail: { jenis },
  });
  selesai("Aset landing terpasang. Status landing menjadi draf; ajukan untuk persetujuan Kepala.");
}

/** Lepas logo/hero/foto galeri dari landing (berkas kembali privat). */
export async function lepasAsetLanding(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH"], {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "LANDING_PAGE_MADRASAH");
  const jenis = jenisAset(formData);
  const landing = await prisma.landingMadrasah.findUnique({
    where: { madrasahId: session.madrasahId },
  });
  if (!landing) gagal("Landing page belum dibuat.");

  let berkasId: string | null = null;
  if (jenis === "galeri") {
    berkasId = String(formData.get("berkasId") ?? "") || null;
    if (!berkasId) gagal("Foto galeri tidak ditemukan.");
    await prisma.landingGaleri.deleteMany({
      where: { landingMadrasahId: landing.id, berkasId },
    });
  } else {
    berkasId = jenis === "logo" ? landing.logoBerkasId : landing.heroBerkasId;
    await prisma.landingMadrasah.update({
      where: { id: landing.id },
      data: jenis === "logo" ? { logoBerkasId: null } : { heroBerkasId: null },
    });
  }

  if (berkasId) {
    const masihDiGaleri = await prisma.landingGaleri.count({
      where: { berkasId },
    });
    const segar = await prisma.landingMadrasah.findUnique({
      where: { id: landing.id },
      select: { logoBerkasId: true, heroBerkasId: true },
    });
    if (
      masihDiGaleri === 0 &&
      segar?.logoBerkasId !== berkasId &&
      segar?.heroBerkasId !== berkasId
    ) {
      await prisma.berkas.updateMany({
        where: { id: berkasId, madrasahId: session.madrasahId },
        data: { visibilitas: "PRIVAT" },
      });
    }
  }
  await tandaiDraf(session.madrasahId);
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "LEPAS_ASET_LANDING",
    entitas: "LandingMadrasah",
    entitasId: landing.id,
    detail: { jenis, berkasId },
  });
  selesai("Aset dilepas dari landing. Status landing menjadi draf.");
}
