"use server";

import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";

/** Admin awal mengatur kata sandinya sendiri lewat tautan undangan. */
export async function terimaUndanganAdmin(
  token: string,
  formData: FormData,
): Promise<void> {
  const password = String(formData.get("password") ?? "");
  const konfirmasi = String(formData.get("konfirmasi") ?? "");
  const gagal = (pesan: string): never =>
    redirect(`/undangan/${token}?error=${encodeURIComponent(pesan)}`);

  if (password.length < 8) gagal("Kata sandi minimal 8 karakter.");
  if (password !== konfirmasi) gagal("Konfirmasi kata sandi tidak sama.");

  const undangan = await prisma.undanganAdmin.findUnique({
    where: { tokenHash: createHash("sha256").update(token).digest("hex") },
    include: {
      user: { select: { id: true, email: true, nama: true, deletedAt: true, isAktif: true } },
      madrasah: {
        select: { id: true, nama: true, statusLangganan: true, deletedAt: true },
      },
    },
  });
  if (!undangan) {
    redirect(`/undangan/${token}?error=${encodeURIComponent("Tautan undangan tidak berlaku atau sudah kedaluwarsa. Minta tautan baru ke operator platform.")}`);
  }
  if (
    undangan.dipakaiAt ||
    undangan.berakhirAt <= new Date() ||
    undangan.user.deletedAt ||
    !undangan.user.isAktif ||
    undangan.madrasah.deletedAt
  ) {
    gagal("Tautan undangan tidak berlaku atau sudah kedaluwarsa. Minta tautan baru ke operator platform.");
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: undangan.user.id },
      data: { passwordHash: await bcrypt.hash(password, 10) },
    }),
    prisma.undanganAdmin.update({
      where: { id: undangan.id },
      data: { dipakaiAt: new Date() },
    }),
  ]);
  await catatAudit({
    madrasahId: undangan.madrasah.id,
    userId: undangan.user.id,
    aksi: "UNDANGAN_ADMIN_DITERIMA",
    entitas: "UndanganAdmin",
    entitasId: undangan.id,
  });
  await createSession({
    userId: undangan.user.id,
    email: undangan.user.email,
    nama: undangan.user.nama,
    isOperator: false,
    madrasahId: undangan.madrasah.id,
    madrasahNama: undangan.madrasah.nama,
    role: "ADMIN_MADRASAH",
    statusLangganan: undangan.madrasah.statusLangganan,
  });
  redirect(
    undangan.madrasah.statusLangganan === "NONAKTIF"
      ? "/privasi-data"
      : "/dashboard",
  );
}
