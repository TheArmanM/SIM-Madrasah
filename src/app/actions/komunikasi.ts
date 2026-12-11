"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { TargetPengumuman } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole, requireTenant } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";
import {
  notifikasiUntukRole,
  ROLE_BUAT_PENGUMUMAN,
  roleUntukTarget,
  TARGET_LABEL,
  TARGET_LIST,
} from "@/lib/notifikasi";

// Tahap 7: pengumuman & notifikasi dalam aplikasi.

function gagal(path: string, pesan: string): never {
  redirect(`${path}?error=${encodeURIComponent(pesan)}`);
}

function selesai(path: string, pesan: string): never {
  revalidatePath(path);
  redirect(`${path}?sukses=${encodeURIComponent(pesan)}`);
}

function teks(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

export async function buatPengumuman(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_BUAT_PENGUMUMAN);
  const madrasahId = session.madrasahId;
  const path = "/pengumuman";
  const judul = teks(formData, "judul");
  const isi = teks(formData, "isi");
  const target = teks(formData, "target") as TargetPengumuman;

  if (!judul) gagal(path, "Judul pengumuman wajib diisi.");
  if (!isi) gagal(path, "Isi pengumuman wajib diisi.");
  if (!TARGET_LIST.includes(target)) gagal(path, "Target pengumuman tidak valid.");

  const pengumuman = await prisma.pengumuman.create({
    data: { madrasahId, judul, isi, target, dibuatOlehId: session.userId },
  });
  const terkirim = await notifikasiUntukRole({
    madrasahId,
    roles: roleUntukTarget(target),
    kecualiUserId: session.userId,
    notifikasi: {
      judul: `Pengumuman: ${judul}`,
      isi,
      tautan: "/pengumuman",
    },
  });

  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "BUAT",
    entitas: "Pengumuman",
    entitasId: pengumuman.id,
    detail: { judul, target, notifikasiTerkirim: terkirim },
  });
  selesai(
    path,
    `Pengumuman "${judul}" untuk ${TARGET_LABEL[target]} diterbitkan. Notifikasi terkirim ke ${terkirim} pengguna.`,
  );
}

export async function toggleAktifPengumuman(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_BUAT_PENGUMUMAN);
  const madrasahId = session.madrasahId;
  const path = "/pengumuman";
  const pengumumanId = teks(formData, "pengumumanId");

  const pengumuman = await prisma.pengumuman.findFirst({
    where: { id: pengumumanId, madrasahId },
  });
  if (!pengumuman) gagal(path, "Pengumuman tidak ditemukan.");

  const isAktif = !pengumuman.isAktif;
  await prisma.pengumuman.update({
    where: { id: pengumuman.id },
    data: { isAktif },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "Pengumuman",
    entitasId: pengumuman.id,
    detail: { judul: pengumuman.judul, isAktif },
  });
  selesai(
    path,
    `Pengumuman "${pengumuman.judul}" ${isAktif ? "diaktifkan" : "dinonaktifkan"}.`,
  );
}

export async function tandaiNotifikasiDibaca(formData: FormData): Promise<void> {
  const session = await requireTenant();
  const notifikasiId = teks(formData, "notifikasiId");
  // Hanya notifikasi milik sendiri di tenant sesi yang bisa ditandai.
  await prisma.notifikasi.updateMany({
    where: {
      id: notifikasiId,
      madrasahId: session.madrasahId,
      userId: session.userId,
      dibacaAt: null,
    },
    data: { dibacaAt: new Date() },
  });
  revalidatePath("/notifikasi");
  revalidatePath("/portal");
  redirect("/notifikasi?sukses=" + encodeURIComponent("Notifikasi ditandai dibaca."));
}

export async function tandaiSemuaNotifikasiDibaca(): Promise<void> {
  const session = await requireTenant();
  const hasil = await prisma.notifikasi.updateMany({
    where: {
      madrasahId: session.madrasahId,
      userId: session.userId,
      dibacaAt: null,
    },
    data: { dibacaAt: new Date() },
  });
  revalidatePath("/notifikasi");
  revalidatePath("/portal");
  redirect(
    "/notifikasi?sukses=" +
      encodeURIComponent(`${hasil.count} notifikasi ditandai dibaca.`),
  );
}

/** Edit pengumuman oleh pembuatnya atau admin/TU/kepala madrasah. */
export async function ubahPengumuman(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_BUAT_PENGUMUMAN);
  const madrasahId = session.madrasahId;
  const path = "/pengumuman";
  const judul = teks(formData, "judul");
  const isi = teks(formData, "isi");
  const target = teks(formData, "target") as TargetPengumuman;
  if (!judul) gagal(path, "Judul pengumuman wajib diisi.");
  if (!isi) gagal(path, "Isi pengumuman wajib diisi.");
  if (!TARGET_LIST.includes(target)) gagal(path, "Target pengumuman tidak valid.");

  const pengumuman = await prisma.pengumuman.findFirst({
    where: { id: teks(formData, "pengumumanId"), madrasahId },
  });
  if (!pengumuman) gagal(path, "Pengumuman tidak ditemukan.");
  // ROLE_BUAT_PENGUMUMAN = admin/TU/kepala; pembuat selalu salah satunya.
  const isAktif = formData.get("isAktif") === "on";
  await prisma.pengumuman.update({
    where: { id: pengumuman.id },
    data: { judul, isi, target, isAktif },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "Pengumuman",
    entitasId: pengumuman.id,
    detail: { judul, target, isAktif },
  });
  selesai(path, `Pengumuman "${judul}" diperbarui.`);
}
