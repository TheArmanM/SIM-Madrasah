"use server";

import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { destroySession, requireSession, validasiTenant } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";
import {
  DEMO_SLUG,
  EMAIL_ADMIN_DEMO,
  EMAIL_OPERATOR_AWAL,
  siapkanTenantDemo,
} from "@/lib/demo-tenant";

/**
 * Setup awal platform dalam satu form:
 * - Operator Platform admin@sim-madrasah.my.id, tanpa membership tenant.
 * - Tenant demo madrasah-demo dengan Admin demo@sim-madrasah.my.id.
 * - Kata sandi operator dan admin demo diketik Zahra sendiri di form ini
 *   (minimal 12 karakter), tidak dikarang/dikirim lewat chat, dan tidak
 *   memakai tautan undangan terpisah.
 * - Setelah operator + admin demo berhasil dibuat, akun lama
 *   hasan@aliyah.com dinonaktifkan agar tidak dapat login lagi. Data
 *   tenant lama tidak dihapus/diubah.
 *
 * Siapa yang boleh menjalankan:
 * - Selagi belum ada operator: Admin/Kepala tenant yang sudah login
 *   (bukan sesi izin bantuan), sebagai otorisasi sekali pakai.
 * - Sesudah operator ada: hanya operator, untuk melengkapi tenant demo
 *   secara idempoten. Kata sandi yang sudah ada tidak ditimpa.
 */

const PATH = "/setup-awal";
const EMAIL_ADMIN_LAMA = "hasan@aliyah.com";

function gagal(pesan: string): never {
  redirect(`${PATH}?error=${encodeURIComponent(pesan)}`);
}

function validasiKataSandiBaru(
  formData: FormData,
  field: string,
  fieldKonfirmasi: string,
  label: string,
): string {
  const password = String(formData.get(field) ?? "");
  const konfirmasi = String(formData.get(fieldKonfirmasi) ?? "");
  if (password.length < 12) {
    gagal(`Kata sandi ${label} minimal 12 karakter.`);
  }
  if (password !== konfirmasi) {
    gagal(`Konfirmasi kata sandi ${label} tidak sama.`);
  }
  return password;
}

export async function setupAwalOperatorDemo(
  formData: FormData,
): Promise<void> {
  const session = await requireSession();

  const [operatorList, penggunaOperator, penggunaAdminDemo, tenantDemoAda] =
    await Promise.all([
      prisma.user.findMany({
        where: { isOperator: true, deletedAt: null },
        select: { id: true, email: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.user.findUnique({
        where: { email: EMAIL_OPERATOR_AWAL },
        select: { id: true, isOperator: true, isAktif: true, deletedAt: true },
      }),
      prisma.user.findUnique({
        where: { email: EMAIL_ADMIN_DEMO },
        select: { id: true, isOperator: true, isAktif: true, deletedAt: true },
      }),
      prisma.madrasah.findUnique({
        where: { slug: DEMO_SLUG },
        select: { id: true, hapusDimintaAt: true },
      }),
    ]);

  let boleh = false;
  if (session.isOperator && !session.aksesBantuanId) {
    boleh = true;
  } else if (
    operatorList.length === 0 &&
    session.madrasahId &&
    !session.aksesBantuanId
  ) {
    const hasil = await validasiTenant(session);
    boleh =
      hasil !== null &&
      (hasil.session.role === "ADMIN_MADRASAH" ||
        hasil.session.role === "KEPALA_MADRASAH");
  }
  if (!boleh) {
    gagal(
      operatorList.length === 0
        ? "Setup awal hanya dapat dijalankan Admin/Kepala Madrasah yang sudah login."
        : "Operator platform sudah ada. Masuk sebagai operator untuk mengelola tenant demo.",
    );
  }

  if (tenantDemoAda?.hapusDimintaAt) {
    gagal(
      "Tenant demo sedang dalam masa tenggang penghapusan. Batalkan permintaan penghapusannya dulu dari tenant demo.",
    );
  }

  // Validasi semua konflik dan kata sandi SEBELUM mengubah apa pun, agar
  // kegagalan tidak meninggalkan setup setengah jadi atau menonaktifkan
  // akun lama sebelum penggantinya siap.
  const perluOperatorBaru = operatorList.length === 0;
  if (perluOperatorBaru && penggunaOperator) {
    gagal(
      `Email ${EMAIL_OPERATOR_AWAL} sudah terdaftar sebagai pengguna biasa. Setup tidak menimpa akun yang sudah ada.`,
    );
  }
  if (
    !perluOperatorBaru &&
    (!penggunaOperator ||
      !penggunaOperator.isOperator ||
      penggunaOperator.deletedAt)
  ) {
    gagal(
      `Operator yang ada bukan ${EMAIL_OPERATOR_AWAL}. Setup dihentikan agar tidak membuat operator kedua.`,
    );
  }

  let adminDemoSudahSah = false;
  if (penggunaAdminDemo) {
    if (penggunaAdminDemo.isOperator || penggunaAdminDemo.deletedAt) {
      gagal(
        `Email ${EMAIL_ADMIN_DEMO} sudah dipakai akun lain. Setup tidak menimpa akun yang sudah ada.`,
      );
    }
    const membershipDemo = tenantDemoAda
      ? await prisma.membership.findFirst({
          where: {
            userId: penggunaAdminDemo.id,
            madrasahId: tenantDemoAda.id,
            role: "ADMIN_MADRASAH",
          },
          select: { id: true },
        })
      : null;
    if (!membershipDemo) {
      gagal(
        `Email ${EMAIL_ADMIN_DEMO} sudah dipakai akun yang bukan admin tenant demo. Setup tidak menimpa akun yang sudah ada.`,
      );
    }
    adminDemoSudahSah = true;
  }

  const namaOperator =
    String(formData.get("namaOperator") ?? "").trim() || "Operator Platform";
  const namaAdminDemo =
    String(formData.get("namaAdminDemo") ?? "").trim() || "Admin Madrasah Demo";

  const passwordOperator = perluOperatorBaru
    ? validasiKataSandiBaru(
        formData,
        "passwordOperator",
        "konfirmasiOperator",
        "operator",
      )
    : null;
  const passwordAdminDemo = !adminDemoSudahSah
    ? validasiKataSandiBaru(
        formData,
        "passwordAdminDemo",
        "konfirmasiAdminDemo",
        "admin demo",
      )
    : null;
  if (
    passwordOperator &&
    passwordAdminDemo &&
    passwordOperator === passwordAdminDemo
  ) {
    gagal(
      "Kata sandi operator dan admin demo harus berbeda agar kedua akun tidak berbagi kredensial yang sama.",
    );
  }

  // 1) Operator pertama, tanpa membership tenant mana pun.
  let operatorDibuat = false;
  if (perluOperatorBaru && passwordOperator) {
    const passwordHash = await bcrypt.hash(passwordOperator, 10);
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
          isAktif: true,
        },
      });
      operatorDibuat = true;
    });
    if (!operatorDibuat) {
      gagal(
        "Operator platform baru saja dibuat oleh proses lain. Masuk sebagai operator untuk melanjutkan setup tenant demo.",
      );
    }
    await catatAudit({
      userId: session.userId,
      aksi: "OPERATOR_AWAL_DIBUAT",
      entitas: "User",
      detail: { email: EMAIL_OPERATOR_AWAL, nama: namaOperator },
    });
  }

  // 2) Admin demo dengan kata sandi yang diketik Zahra di form ini.
  //    Akun yang sudah sah tidak ditimpa kata sandinya saat setup ulang.
  let adminDemoId = penggunaAdminDemo?.id;
  let adminDemoDibuat = false;
  if (!adminDemoSudahSah && passwordAdminDemo) {
    const adminDemo = await prisma.user.create({
      data: {
        email: EMAIL_ADMIN_DEMO,
        nama: namaAdminDemo,
        passwordHash: await bcrypt.hash(passwordAdminDemo, 10),
        isAktif: true,
      },
      select: { id: true },
    });
    adminDemoId = adminDemo.id;
    adminDemoDibuat = true;
  }
  if (!adminDemoId) {
    gagal("Admin demo gagal disiapkan. Jalankan setup lagi.");
  }

  // 3) Tenant demo + data contoh alur inti (idempoten). Portal siswa/wali
  //    tetap berkata sandi acak tak diketahui; admin demo meresetnya
  //    sendiri lewat menu Pengguna.
  let madrasahDemo;
  try {
    const hasil = await siapkanTenantDemo(prisma, {
      adminUserId: adminDemoId,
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

  // Pastikan admin demo aktif dan tidak punya undangan lama yang masih
  // dapat dipakai untuk mengganti kata sandinya.
  await prisma.$transaction([
    prisma.user.update({
      where: { id: adminDemoId },
      data: { isAktif: true },
    }),
    prisma.undanganAdmin.deleteMany({
      where: {
        userId: adminDemoId,
        madrasahId: madrasahDemo.id,
        dipakaiAt: null,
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
      adminDemo: EMAIL_ADMIN_DEMO,
      adminDemoDibuat,
      operatorDibuat,
    },
  });

  // 4) Terakhir, setelah operator + admin demo berhasil: nonaktifkan akun
  //    lama. Guard sesi memvalidasi isAktif ke database setiap request,
  //    sehingga sesi lama langsung tidak dapat dipakai. Data tenant lama
  //    dan riwayatnya tidak dihapus.
  const adminLama = await prisma.user.findUnique({
    where: { email: EMAIL_ADMIN_LAMA },
    select: { id: true, isAktif: true },
  });
  let adminLamaDinonaktifkan = false;
  if (adminLama?.isAktif) {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: adminLama.id },
        data: { isAktif: false },
      }),
      prisma.membership.updateMany({
        where: { userId: adminLama.id },
        data: { isAktif: false },
      }),
    ]);
    adminLamaDinonaktifkan = true;
    await catatAudit({
      userId: session.userId,
      aksi: "ADMIN_LAMA_DINONAKTIFKAN",
      entitas: "User",
      entitasId: adminLama.id,
      detail: {
        email: EMAIL_ADMIN_LAMA,
        digantikanOperator: EMAIL_OPERATOR_AWAL,
        digantikanAdminDemo: EMAIL_ADMIN_DEMO,
      },
    });
  }

  revalidatePath(PATH);
  revalidatePath("/operator");

  const pesanSukses = `Setup selesai: operator ${EMAIL_OPERATOR_AWAL} dan admin demo ${EMAIL_ADMIN_DEMO} siap${adminLamaDinonaktifkan ? `, akun lama ${EMAIL_ADMIN_LAMA} dinonaktifkan` : ""}. Masuk sebagai operator untuk memeriksa /operator, atau sebagai admin demo untuk membuka tenant demo.`;

  // Bila sesi saat ini milik akun lama yang baru dinonaktifkan, akhiri
  // sesi dan arahkan ke login dengan akun baru.
  if (session.email.toLowerCase() === EMAIL_ADMIN_LAMA) {
    await destroySession();
    redirect(`/login?sukses=${encodeURIComponent(pesanSukses)}`);
  }
  redirect(`${PATH}?sukses=${encodeURIComponent(pesanSukses)}`);
}
