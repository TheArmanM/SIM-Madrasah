"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { createSession, requireSession } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";

// Tahap akhir: akun saya (ganti kata sandi) & pengalih madrasah.

export async function gantiKataSandi(formData: FormData): Promise<void> {
  const session = await requireSession();
  const lama = String(formData.get("kataSandiLama") ?? "");
  const baru = String(formData.get("kataSandiBaru") ?? "");
  const konfirmasi = String(formData.get("konfirmasi") ?? "");
  const gagal = (pesan: string): never =>
    redirect(`/akun?error=${encodeURIComponent(pesan)}`);

  if (baru.length < 8) gagal("Kata sandi baru minimal 8 karakter.");
  if (baru !== konfirmasi) gagal("Konfirmasi kata sandi baru tidak sama.");
  if (baru === lama) gagal("Kata sandi baru harus berbeda dari kata sandi lama.");

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || user.deletedAt || !user.isAktif) {
    redirect("/akun?error=" + encodeURIComponent("Akun tidak ditemukan."));
  }
  if (!(await bcrypt.compare(lama, user.passwordHash))) {
    gagal("Kata sandi lama salah.");
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(baru, 10) },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: user.id,
    aksi: "UBAH",
    entitas: "User",
    entitasId: user.id,
    detail: { gantiKataSandi: true },
  });
  revalidatePath("/akun");
  redirect(
    "/akun?sukses=" +
      encodeURIComponent("Kata sandi berhasil diganti. Gunakan kata sandi baru saat masuk berikutnya."),
  );
}

/** Pindah konteks tenant ke membership aktif milik pengguna sendiri. */
export async function gantiMadrasah(formData: FormData): Promise<void> {
  const session = await requireSession();
  if (session.aksesBantuanId) redirect("/dashboard?error=akses-ditolak");
  const membershipId = String(formData.get("membershipId") ?? "");
  const membership = await prisma.membership.findFirst({
    where: {
      id: membershipId,
      userId: session.userId,
      isAktif: true,
      madrasah: { deletedAt: null },
    },
    include: { madrasah: { select: { nama: true, statusLangganan: true, hapusDimintaAt: true } } },
  });
  if (!membership) redirect("/dashboard?error=akses-ditolak");
  const tenantNonaktif =
    membership.madrasah.statusLangganan === "NONAKTIF" ||
    Boolean(membership.madrasah.hapusDimintaAt);
  if (
    tenantNonaktif &&
    membership.role !== "ADMIN_MADRASAH" &&
    membership.role !== "KEPALA_MADRASAH"
  ) {
    redirect("/langganan-nonaktif");
  }

  await createSession({
    userId: session.userId,
    email: session.email,
    nama: session.nama,
    isOperator: session.isOperator,
    madrasahId: membership.madrasahId,
    madrasahNama: membership.madrasah.nama,
    role: membership.role,
    statusLangganan: membership.madrasah.statusLangganan,
  });
  await catatAudit({
    madrasahId: membership.madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "Membership",
    entitasId: membership.id,
    detail: { gantiMadrasah: membership.madrasah.nama, role: membership.role },
  });
  redirect(
    membership.role === "SISWA" || membership.role === "WALI_MURID"
      ? "/portal"
      : "/dashboard",
  );
}
