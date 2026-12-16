"use server";

import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { destroySession, getSession, validasiTenant, type SessionPayload } from "@/lib/auth";
import {
  buatKodeSetupMentah,
  hashKodeSetup,
  kodeSetupMasihBerlaku,
  KODE_SETUP_MENIT,
} from "@/lib/kode-setup";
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


export interface HasilKodeSetup {
  kode?: string;
  error?: string;
}

async function sesiAdminKepalaTanpaOperator(): Promise<SessionPayload | null> {
  const mentah = await getSession();
  if (!mentah || mentah.aksesBantuanId || !mentah.madrasahId) return null;
  const operatorAda = await prisma.user.count({
    where: { isOperator: true, deletedAt: null },
  });
  if (operatorAda > 0) return null;
  const hasil = await validasiTenant(mentah);
  if (
    !hasil ||
    (hasil.session.role !== "ADMIN_MADRASAH" &&
      hasil.session.role !== "KEPALA_MADRASAH")
  ) {
    return null;
  }
  return hasil.session;
}

/**
 * Membuat kode bootstrap sekali pakai (15 menit) agar setup dapat
 * dijalankan di domain aplikasi tanpa sesi admin lama. Hanya
 * Admin/Kepala yang sudah login dan hanya selagi belum ada operator.
 * Kode mentah hanya dikembalikan ke sesi pembuatnya; database menyimpan
 * hash. Membuat kode baru membatalkan kode lama yang belum dipakai.
 */
export async function buatKodeSetupAwal(): Promise<HasilKodeSetup> {
  const session = await sesiAdminKepalaTanpaOperator();
  if (!session) {
    return {
      error:
        "Kode setup hanya dapat dibuat Admin/Kepala Madrasah yang sudah login, selagi belum ada operator platform.",
    };
  }
  const kode = buatKodeSetupMentah();
  const sekarang = new Date();
  await prisma.$transaction(async (tx) => {
    // Serialisasi pembuatan kode: dua permintaan bersamaan tidak boleh
    // saling membatalkan kode yang sedang ditampilkan ke pembuatnya.
    // $executeRaw, bukan $queryRaw: pg_advisory_xact_lock mengembalikan
    // void yang gagal dideserialisasi Prisma dan membuat aksi 500.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(72806865)`;
    await tx.kodeSetupAwal.updateMany({
      where: { dipakaiAt: null },
      data: { dipakaiAt: sekarang },
    });
    await tx.kodeSetupAwal.create({
      data: {
        tokenHash: hashKodeSetup(kode),
        dibuatOlehId: session.userId,
        berakhirAt: new Date(sekarang.getTime() + KODE_SETUP_MENIT * 60_000),
      },
    });
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "KODE_SETUP_AWAL_DIBUAT",
    entitas: "KodeSetupAwal",
    detail: { berlakuMenit: KODE_SETUP_MENIT },
  });
  return { kode };
}

export async function setupAwalOperatorDemo(
  formData: FormData,
): Promise<void> {
  try {
    await jalankanSetupAwalOperatorDemo(formData);
  } catch (e) {
    // Redirect Next.js dilempar sebagai error ber-digest NEXT_REDIRECT;
    // teruskan apa adanya. Error lain jangan jadi halaman 500: tampilkan
    // sebagai pesan form agar setup dapat diulang dengan aman (idempoten).
    const digest = (e as { digest?: unknown })?.digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
      throw e;
    }
    console.error("setupAwalOperatorDemo gagal:", e);
    gagal(
      "Setup gagal karena kesalahan server. Tidak ada yang perlu diulang dari awal: periksa status di halaman ini, lalu jalankan setup lagi.",
    );
  }
}

async function jalankanSetupAwalOperatorDemo(
  formData: FormData,
): Promise<void> {
  const sessionMentah = await getSession();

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

  // Otorisasi: sesi operator, sesi Admin/Kepala (belum ada operator),
  // atau kode setup sekali pakai yang dibuat Admin/Kepala itu.
  let session: SessionPayload | null = null;
  let kodeSetupId: string | null = null;
  if (sessionMentah?.isOperator && !sessionMentah.aksesBantuanId) {
    const operator = await prisma.user.findFirst({
      where: {
        id: sessionMentah.userId,
        isOperator: true,
        isAktif: true,
        deletedAt: null,
      },
      select: { id: true, email: true, nama: true },
    });
    if (operator) {
      session = {
        userId: operator.id,
        email: operator.email,
        nama: operator.nama,
        isOperator: true,
      };
    }
  }
  if (!session && operatorList.length === 0) {
    session = await sesiAdminKepalaTanpaOperator();
  }
  if (!session && operatorList.length === 0) {
    const kode = String(formData.get("kodeSetup") ?? "").trim();
    if (kode) {
      const baris = await prisma.kodeSetupAwal.findUnique({
        where: { tokenHash: hashKodeSetup(kode) },
        select: {
          id: true,
          dipakaiAt: true,
          berakhirAt: true,
          dibuatOleh: {
            select: { id: true, email: true, nama: true, isAktif: true, deletedAt: true },
          },
        },
      });
      if (baris && kodeSetupMasihBerlaku(baris)) {
        kodeSetupId = baris.id;
        session = {
          userId: baris.dibuatOleh.id,
          email: baris.dibuatOleh.email,
          nama: baris.dibuatOleh.nama,
          isOperator: false,
        };
      }
    }
  }
  if (!session) {
    gagal(
      operatorList.length === 0
        ? "Setup awal memerlukan login Admin/Kepala Madrasah atau kode setup sekali pakai yang masih berlaku."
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
  // Sandi operator dan admin demo boleh sama pada setup awal (Secure Vault
  // hanya menyimpan satu login per domain). Operator disarankan mengganti
  // sandinya setelah login pertama lewat /akun bila sama dengan demo.

  // Klaim kode setup secara atomik sebelum mengubah apa pun agar tidak
  // dapat dipakai dua kali; kode hangus walau langkah berikutnya gagal
  // dan Admin/Kepala dapat membuat kode baru.
  if (kodeSetupId) {
    const klaim = await prisma.kodeSetupAwal.updateMany({
      where: { id: kodeSetupId, dipakaiAt: null, berakhirAt: { gt: new Date() } },
      data: { dipakaiAt: new Date() },
    });
    if (klaim.count !== 1) {
      gagal("Kode setup sudah dipakai atau kedaluwarsa. Buat kode baru dari sesi Admin/Kepala.");
    }
    await catatAudit({
      userId: session.userId,
      aksi: "KODE_SETUP_AWAL_DIPAKAI",
      entitas: "KodeSetupAwal",
      entitasId: kodeSetupId,
    });
  }

  // 1) Operator pertama, tanpa membership tenant mana pun.
  let operatorDibuat = false;
  if (perluOperatorBaru && passwordOperator) {
    const passwordHash = await bcrypt.hash(passwordOperator, 10);
    await prisma.$transaction(async (tx) => {
      // Kunci agar dua setup bersamaan tidak membuat dua operator awal.
      // $executeRaw: pg_advisory_xact_lock mengembalikan void yang
      // gagal dideserialisasi $queryRaw (penyebab error 500 saat submit).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(72806864)`;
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

  // Bootstrap publik tertutup begitu operator terbentuk.
  await prisma.kodeSetupAwal.updateMany({
    where: { dipakaiAt: null },
    data: { dipakaiAt: new Date() },
  });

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
