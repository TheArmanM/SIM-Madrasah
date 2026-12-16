"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  destroySession,
  ROLE_PRIORITY,
  type SessionPayload,
} from "@/lib/auth";
import { catatAudit } from "@/lib/audit";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

async function buildSessionPayload(user: {
  id: string;
  email: string;
  nama: string;
  isOperator: boolean;
}): Promise<SessionPayload> {
  const memberships = await prisma.membership.findMany({
    where: {
      userId: user.id,
      isAktif: true,
      madrasah: { deletedAt: null },
    },
    include: { madrasah: { select: { id: true, nama: true, statusLangganan: true, hapusDimintaAt: true } } },
    orderBy: { createdAt: "asc" },
  });
  // Pilih membership dengan role prioritas tertinggi sebagai konteks aktif.
  // (Pengalih madrasah untuk pengguna multi-membership menyusul.)
  memberships.sort(
    (a, b) => ROLE_PRIORITY.indexOf(a.role) - ROLE_PRIORITY.indexOf(b.role),
  );
  // Tenant nonaktif/minta hapus hanya dapat dimasuki Admin/Kepala untuk
  // halaman privasi, ekspor, dan pembatalan penghapusan.
  const dapatDimasuki = memberships.filter(
    (m) =>
      (m.madrasah.statusLangganan !== "NONAKTIF" &&
        !m.madrasah.hapusDimintaAt) ||
      m.role === "ADMIN_MADRASAH" ||
      m.role === "KEPALA_MADRASAH",
  );
  const aktif = dapatDimasuki[0];
  return {
    userId: user.id,
    email: user.email,
    nama: user.nama,
    isOperator: user.isOperator,
    madrasahId: aktif?.madrasahId,
    madrasahNama: aktif?.madrasah.nama,
    role: aktif?.role,
    statusLangganan: aktif?.madrasah.statusLangganan,
  };
}

export async function loginAction(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const user = await prisma.user.findUnique({ where: { email } });
  const valid =
    user &&
    !user.deletedAt &&
    user.isAktif &&
    (await bcrypt.compare(password, user.passwordHash));
  if (!valid) {
    redirect("/login?error=" + encodeURIComponent("Email atau kata sandi salah."));
  }

  const payload = await buildSessionPayload(user);
  await createSession(payload);
  await catatAudit({
    madrasahId: payload.madrasahId,
    userId: user.id,
    aksi: "LOGIN",
    entitas: "User",
    entitasId: user.id,
  });
  // Akun portal siswa/wali langsung ke /portal, staf ke dashboard.
  redirect(
    payload.role === "SISWA" || payload.role === "WALI_MURID"
      ? "/portal"
      : payload.madrasahId
        ? payload.statusLangganan === "NONAKTIF"
          ? "/privasi-data"
          : "/dashboard"
        : payload.isOperator
          ? "/operator"
          : "/langganan-nonaktif",
  );
}

export async function daftarAction(formData: FormData): Promise<void> {
  const namaMadrasah = String(formData.get("namaMadrasah") ?? "").trim();
  const namaAdmin = String(formData.get("namaAdmin") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const gagal = (pesan: string): never =>
    redirect("/daftar?error=" + encodeURIComponent(pesan));

  if (!namaMadrasah || !namaAdmin || !email) {
    gagal("Semua kolom wajib diisi.");
  }
  if (password.length < 8) {
    gagal("Kata sandi minimal 8 karakter.");
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    gagal("Email sudah terdaftar. Silakan masuk.");
  }

  let slug = slugify(namaMadrasah) || "madrasah";
  if (await prisma.madrasah.findUnique({ where: { slug } })) {
    slug = `${slug}-${Math.random().toString(36).slice(2, 7)}`;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { user, madrasah } = await prisma.$transaction(async (tx) => {
    const madrasahBaru = await tx.madrasah.create({
      data: { nama: namaMadrasah, slug, statusLangganan: "UJI_COBA" },
    });
    const userBaru = await tx.user.create({
      data: { email, nama: namaAdmin, passwordHash },
    });
    await tx.membership.create({
      data: {
        userId: userBaru.id,
        madrasahId: madrasahBaru.id,
        role: "ADMIN_MADRASAH",
      },
    });
    // Jenjang standar RA–MAK langsung disiapkan untuk madrasah baru.
    await tx.jenjang.createMany({
      data: [
        { madrasahId: madrasahBaru.id, kode: "RA", nama: "Raudhatul Athfal", urutan: 1 },
        { madrasahId: madrasahBaru.id, kode: "MI", nama: "Madrasah Ibtidaiyah", urutan: 2 },
        { madrasahId: madrasahBaru.id, kode: "MTs", nama: "Madrasah Tsanawiyah", urutan: 3 },
        { madrasahId: madrasahBaru.id, kode: "MA", nama: "Madrasah Aliyah", urutan: 4 },
        { madrasahId: madrasahBaru.id, kode: "MAK", nama: "Madrasah Aliyah Kejuruan", urutan: 5 },
      ],
    });
    return { user: userBaru, madrasah: madrasahBaru };
  });

  await createSession({
    userId: user.id,
    email: user.email,
    nama: user.nama,
    isOperator: false,
    madrasahId: madrasah.id,
    madrasahNama: madrasah.nama,
    role: "ADMIN_MADRASAH",
    statusLangganan: "UJI_COBA",
  });
  await catatAudit({
    madrasahId: madrasah.id,
    userId: user.id,
    aksi: "BUAT",
    entitas: "Madrasah",
    entitasId: madrasah.id,
  });
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
