"use server";

import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSession, validasiTenant } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";
import {
  DEMO_SLUG,
  EMAIL_ADMIN_DEMO,
  EMAIL_OPERATOR_AWAL,
  siapkanTenantDemo,
} from "@/lib/demo-tenant";

/**
 * Setup awal platform: membuat akun Operator Platform pertama dan tenant
 * demo bersih, tanpa akses database langsung dan tanpa kata sandi yang
 * dikarang/dikirim lewat chat.
 *
 * Siapa yang boleh menjalankan:
 * - Selagi belum ada operator: Admin/Kepala Madrasah tenant yang sudah
 *   login (bukan sesi izin bantuan). Ia mengetik kata sandi operator
 *   sendiri di form ini.
 * - Sesudah operator ada: hanya operator itu sendiri, untuk melengkapi
 *   tenant demo atau menerbitkan ulang undangan admin demo.
 *
 * Admin demo tidak diberi kata sandi oleh siapa pun: ia menerima tautan
 * undangan sekali pakai dan mengatur kata sandinya sendiri, sama seperti
 * admin madrasah pelanggan. Akun portal demo dibuat dengan kata sandi
 * acak tak diketahui; admin demo meresetnya lewat menu Pengguna.
 */

const PATH = "/setup-awal";

function gagal(pesan: string): never {
  redirect(`${PATH}?error=${encodeURIComponent(pesan)}`);
}

export async function setupAwalOperatorDemo(
  formData: FormData,
): Promise<void> {
  const session = await requireSession();
  const jumlahOperator = await prisma.user.count({
    where: { isOperator: true, deletedAt: null },
  });

  let boleh = false;
  if (session.isOperator && !session.aksesBantuanId) {
    boleh = true;
  } else if (jumlahOperator === 0 && session.madrasahId && !session.aksesBantuanId) {
    const hasil = await validasiTenant(session);
    boleh =
      hasil !== null &&
      (hasil.session.role === "ADMIN_MADRASAH" ||
        hasil.session.role === "KEPALA_MADRASAH");
  }
  if (!boleh) {
    gagal(
      jumlahOperator === 0
        ? "Setup awal hanya dapat dijalankan Admin/Kepala Madrasah yang sudah login."
        : "Operator platform sudah ada. Masuk sebagai operator untuk mengelola tenant demo.",
    );
  }

  const namaOperator =
    String(formData.get("namaOperator") ?? "").trim() || "Operator Platform";
  const namaAdminDemo =
    String(formData.get("namaAdminDemo") ?? "").trim() || "Admin Madrasah Demo";
  const emailAdminDemo =
    String(formData.get("emailAdminDemo") ?? "").trim().toLowerCase() ||
    EMAIL_ADMIN_DEMO;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAdminDemo)) {
    gagal("Email admin demo tidak valid.");
  }
  if (emailAdminDemo === EMAIL_OPERATOR_AWAL) {
    gagal("Email admin demo harus berbeda dari email operator.");
  }

  // 1) Akun operator pertama (tanpa membership tenant mana pun).
  let operatorDibuat = false;
  if (jumlahOperator === 0) {
    const password = String(formData.get("passwordOperator") ?? "");
    const konfirmasi = String(formData.get("konfirmasiOperator") ?? "");
    if (password.length < 12) {
      gagal("Kata sandi operator minimal 12 karakter.");
    }
    if (password !== konfirmasi) {
      gagal("Konfirmasi kata sandi operator tidak sama.");
    }
    const emailDipakai = await prisma.user.findUnique({
      where: { email: EMAIL_OPERATOR_AWAL },
      select: { id: true },
    });
    if (emailDipakai) {
      gagal(
        `Email ${EMAIL_OPERATOR_AWAL} sudah terdaftar sebagai pengguna biasa. Promosikan akun itu lewat database atau ganti emailnya dulu; setup tidak menimpa akun yang sudah ada.`,
      );
    }
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.$transaction(async (tx) => {
      // Kunci agar dua setup bersamaan tidak membuat dua operator awal.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(72806864)`;
      const sudahAda = await tx.user.count({
        where: { isOperator: true, deletedAt: null },
      });
      if (sudahAda > 0) return;
      await tx.user.create({
        data: {
          email: EMAIL_OPERATOR_AWAL,
          nama: namaOperator,
          passwordHash,
          isOperator: true,
        },
      });
      operatorDibuat = true;
    });
    if (operatorDibuat) {
      await catatAudit({
        userId: session.userId,
        aksi: "OPERATOR_AWAL_DIBUAT",
        entitas: "User",
        detail: { email: EMAIL_OPERATOR_AWAL, nama: namaOperator },
      });
    }
  }

  // 2) Admin demo: pengguna baru menerima undangan; pengguna lama hanya
  //    boleh bila ia memang admin tenant demo (tidak menimpa akun lain).
  const tenantDemoAda = await prisma.madrasah.findUnique({
    where: { slug: DEMO_SLUG },
    select: { id: true, hapusDimintaAt: true },
  });
  if (tenantDemoAda?.hapusDimintaAt) {
    gagal(
      "Tenant demo sedang dalam masa tenggang penghapusan. Batalkan permintaan penghapusannya dulu dari tenant demo.",
    );
  }
  let adminDemo = await prisma.user.findUnique({
    where: { email: emailAdminDemo },
  });
  let adminDemoBaru = false;
  if (adminDemo) {
    const membershipDemo = tenantDemoAda
      ? await prisma.membership.findFirst({
          where: {
            userId: adminDemo.id,
            madrasahId: tenantDemoAda.id,
            role: "ADMIN_MADRASAH",
          },
        })
      : null;
    if (!membershipDemo || adminDemo.isOperator) {
      gagal(
        `Email ${emailAdminDemo} sudah dipakai akun lain yang bukan admin tenant demo. Pakai email admin demo lain.`,
      );
    }
  } else {
    adminDemo = await prisma.user.create({
      data: {
        email: emailAdminDemo,
        nama: namaAdminDemo,
        // Kata sandi acak tak diketahui; admin demo mengatur sendiri
        // lewat tautan undangan sekali pakai.
        passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 10),
      },
    });
    adminDemoBaru = true;
  }

  // 3) Tenant demo + data contoh alur inti (idempoten).
  let madrasahDemo;
  try {
    const hasil = await siapkanTenantDemo(prisma, {
      adminUserId: adminDemo.id,
      hashKataSandiPortal: await bcrypt.hash(
        randomBytes(32).toString("hex"),
        10,
      ),
    });
    madrasahDemo = hasil.madrasah;
  } catch (e) {
    gagal(
      e instanceof Error
        ? e.message
        : "Tenant demo gagal disiapkan. Jalankan setup lagi untuk melengkapinya.",
    );
  }

  // 4) Undangan admin demo baru (undangan lama yang belum dipakai
  //    dibatalkan agar hanya satu tautan aktif).
  const tokenUndangan = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.undanganAdmin.deleteMany({
      where: { userId: adminDemo.id, madrasahId: madrasahDemo.id, dipakaiAt: null },
    }),
    prisma.undanganAdmin.create({
      data: {
        madrasahId: madrasahDemo.id,
        userId: adminDemo.id,
        tokenHash: createHash("sha256").update(tokenUndangan).digest("hex"),
        berakhirAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);
  await catatAudit({
    madrasahId: madrasahDemo.id,
    userId: session.userId,
    aksi: "TENANT_DEMO_DISIAPKAN",
    entitas: "Madrasah",
    entitasId: madrasahDemo.id,
    detail: {
      slug: DEMO_SLUG,
      adminDemo: emailAdminDemo,
      adminDemoBaru,
      operatorDibuat,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(
    "sim_undangan_admin_demo",
    JSON.stringify({
      email: emailAdminDemo,
      tautan: `/undangan/${tokenUndangan}`,
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: PATH,
      maxAge: 10 * 60,
    },
  );
  revalidatePath(PATH);
  revalidatePath("/operator");
  redirect(
    `${PATH}?sukses=${encodeURIComponent(
      operatorDibuat
        ? `Akun operator ${EMAIL_OPERATOR_AWAL} dan tenant demo Madrasah Demo siap. Buka tautan undangan admin demo di bawah ini untuk mengatur kata sandi admin demo, lalu masuk sebagai operator untuk memeriksa /operator.`
        : `Tenant demo Madrasah Demo siap. Buka tautan undangan admin demo di bawah ini untuk mengatur kata sandi admin demo.`,
    )}`,
  );
}
