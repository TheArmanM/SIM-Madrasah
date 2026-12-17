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
  EMAIL_OPERATOR_AWAL,
  TENANT_DEMO,
  siapkanTenantDemo,
  type KonfigurasiTenantDemo,
} from "@/lib/demo-tenant";

/**
 * Setup awal platform dalam satu form:
 * - Operator Platform admin@sim-madrasah.my.id, tanpa membership tenant.
 * - Tiga tenant demo per jenjang: MI (madrasah-demo,
 *   demo@sim-madrasah.my.id), MTs (madrasah-demo-mts,
 *   demo-mts@sim-madrasah.my.id), MA (madrasah-demo-ma,
 *   demo-ma@sim-madrasah.my.id).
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
 * - Sesudah operator ada: hanya operator, untuk membuat/melengkapi
 *   tenant demo secara idempoten. Kata sandi yang sudah ada tidak
 *   ditimpa; admin demo yang belum ada ditetapkan sandinya di form ini.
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
        "Kode setup hanya dapat dibuat Admin/Kepala sekolah/madrasah yang sudah login, selagi belum ada operator platform.",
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

  const [operatorList, penggunaOperator] = await Promise.all([
      prisma.user.findMany({
        where: { isOperator: true, deletedAt: null },
        select: { id: true, email: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.user.findUnique({
        where: { email: EMAIL_OPERATOR_AWAL },
        select: { id: true, isOperator: true, isAktif: true, deletedAt: true },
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
      if (
        baris &&
        kodeSetupMasihBerlaku(baris) &&
        baris.dibuatOleh.isAktif &&
        !baris.dibuatOleh.deletedAt
      ) {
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
        ? "Setup awal memerlukan login Admin/Kepala sekolah/madrasah atau kode setup sekali pakai yang masih berlaku."
        : "Setup Awal & Demo khusus Operator Platform. Tenant Admin/Kepala tidak dapat menjalankannya; masuk sebagai operator untuk mengelola tenant demo.",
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

  interface RencanaTenantDemo {
    konfigurasi: KonfigurasiTenantDemo;
    adminSudahSah: boolean;
    adminId?: string;
    namaAdmin: string;
    passwordAdmin: string | null;
    passwordRole: string | null;
    roleSudahSah: boolean;
  }
  const rencanaDemo: RencanaTenantDemo[] = [];
  for (const konfigurasi of TENANT_DEMO) {
    const [penggunaAdmin, tenantAda] = await Promise.all([
      prisma.user.findUnique({
        where: { email: konfigurasi.emailAdmin },
        select: { id: true, isOperator: true, isAktif: true, deletedAt: true },
      }),
      prisma.madrasah.findUnique({
        where: { slug: konfigurasi.slug },
        select: { id: true, hapusDimintaAt: true },
      }),
    ]);
    if (tenantAda?.hapusDimintaAt) {
      gagal(
        `Tenant demo ${konfigurasi.kodeJenjang} sedang dalam masa tenggang penghapusan. Batalkan permintaan penghapusannya dulu dari tenant demo itu.`,
      );
    }
    let adminSudahSah = false;
    if (penggunaAdmin) {
      if (penggunaAdmin.isOperator || penggunaAdmin.deletedAt) {
        gagal(
          `Email ${konfigurasi.emailAdmin} sudah dipakai akun lain. Setup tidak menimpa akun yang sudah ada.`,
        );
      }
      const membershipDemo = tenantAda
        ? await prisma.membership.findFirst({
            where: {
              userId: penggunaAdmin.id,
              madrasahId: tenantAda.id,
              role: "ADMIN_MADRASAH",
            },
            select: { id: true },
          })
        : null;
      if (!membershipDemo) {
        gagal(
          `Email ${konfigurasi.emailAdmin} sudah dipakai akun yang bukan admin tenant demo ${konfigurasi.kodeJenjang}. Setup tidak menimpa akun yang sudah ada.`,
        );
      }
      adminSudahSah = true;
    }
    // Akun role demo sekolah: semua email harus bebas atau sudah menjadi
    // membership role yang benar di tenant demo ini.
    const akunRoleDemo = [
      ...(konfigurasi.akunRole ?? []).map((a) => ({ email: a.email, role: a.role, label: a.label })),
      ...(konfigurasi.akunRole ? [
        { email: konfigurasi.emailSiswa, role: "SISWA" as const, label: "Siswa" },
        { email: konfigurasi.emailWali, role: "WALI_MURID" as const, label: "Wali" },
      ] : []),
    ];
    let roleSudahSah = akunRoleDemo.length === 0;
    if (akunRoleDemo.length > 0) {
      let semuaSah = true;
      for (const akun of akunRoleDemo) {
        const pengguna = await prisma.user.findUnique({
          where: { email: akun.email },
          select: { id: true, isOperator: true, deletedAt: true },
        });
        if (!pengguna) { semuaSah = false; continue; }
        if (pengguna.isOperator || pengguna.deletedAt) {
          gagal(`Email ${akun.email} sudah dipakai akun lain. Setup tidak menimpa akun yang sudah ada.`);
        }
        const membership = tenantAda ? await prisma.membership.findFirst({
          where: { userId: pengguna.id, madrasahId: tenantAda.id, role: akun.role },
          select: { id: true },
        }) : null;
        if (!membership) {
          gagal(`Email ${akun.email} sudah dipakai akun yang bukan ${akun.label} tenant demo ${konfigurasi.kodeJenjang}. Setup tidak menimpa akun yang sudah ada.`);
        }
      }
      roleSudahSah = semuaSah;
    }
    rencanaDemo.push({
      konfigurasi,
      adminSudahSah,
      adminId: penggunaAdmin?.id,
      namaAdmin:
        String(
          formData.get(`namaAdminDemo${konfigurasi.akhiranField}`) ?? "",
        ).trim() || konfigurasi.namaAdmin,
      passwordAdmin: !adminSudahSah
        ? validasiKataSandiBaru(
            formData,
            `passwordAdminDemo${konfigurasi.akhiranField}`,
            `konfirmasiAdminDemo${konfigurasi.akhiranField}`,
            `admin demo ${konfigurasi.kodeJenjang}`,
          )
        : null,
      roleSudahSah,
      passwordRole: !roleSudahSah
        ? validasiKataSandiBaru(
            formData,
            `passwordRoleDemo${konfigurasi.akhiranField}`,
            `konfirmasiRoleDemo${konfigurasi.akhiranField}`,
            `role demo ${konfigurasi.kodeJenjang}`,
          )
        : null,
    });
  }

  const namaOperator =
    String(formData.get("namaOperator") ?? "").trim() || "Operator Platform";
  const passwordOperator = perluOperatorBaru
    ? validasiKataSandiBaru(
        formData,
        "passwordOperator",
        "konfirmasiOperator",
        "operator",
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

  // 2) Admin + tenant demo per jenjang (MI, MTs, MA). Admin yang sudah
  //    sah tidak ditimpa kata sandinya; yang belum ada dibuat dengan
  //    kata sandi yang diketik Zahra di form ini. Portal siswa/wali
  //    berkata sandi acak tak diketahui; admin demo meresetnya sendiri
  //    lewat menu Pengguna.
  for (const rencana of rencanaDemo) {
    const { konfigurasi } = rencana;
    let adminId = rencana.adminId;
    let adminDibuat = false;
    if (!rencana.adminSudahSah && rencana.passwordAdmin) {
      const adminBaru = await prisma.user.create({
        data: {
          email: konfigurasi.emailAdmin,
          nama: rencana.namaAdmin,
          passwordHash: await bcrypt.hash(rencana.passwordAdmin, 10),
          isAktif: true,
        },
        select: { id: true },
      });
      adminId = adminBaru.id;
      adminDibuat = true;
    }
    if (!adminId) {
      gagal(`Admin demo ${konfigurasi.kodeJenjang} gagal disiapkan. Jalankan setup lagi.`);
    }
    let madrasahDemo;
    try {
      const hasil = await siapkanTenantDemo(
        prisma,
        {
          adminUserId: adminId,
          hashKataSandiPortal: await bcrypt.hash(
            randomBytes(32).toString("hex"),
            10,
          ),
          hashKataSandiRole: rencana.passwordRole
            ? await bcrypt.hash(rencana.passwordRole, 10)
            : undefined,
        },
        konfigurasi,
      );
      madrasahDemo = hasil.madrasah;
    } catch (e) {
      gagal(
        e instanceof Error
          ? e.message
          : `Tenant demo ${konfigurasi.kodeJenjang} gagal disiapkan. Jalankan setup lagi untuk melengkapinya.`,
      );
    }
    await prisma.$transaction([
      prisma.user.update({
        where: { id: adminId },
        data: { isAktif: true },
      }),
      prisma.undanganAdmin.deleteMany({
        where: {
          userId: adminId,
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
        slug: konfigurasi.slug,
        jenjang: konfigurasi.kodeJenjang,
        adminDemo: konfigurasi.emailAdmin,
        adminDemoDibuat: adminDibuat,
        akunRole: (konfigurasi.akunRole ?? []).map((a) => a.email),
        operatorDibuat,
      },
    });
  }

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
        digantikanAdminDemo: TENANT_DEMO.map((t) => t.emailAdmin).join(", "),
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

  const pesanSukses = `Setup selesai: operator ${EMAIL_OPERATOR_AWAL} dan empat tenant demo (MI, MTs, MA, SMP) siap${adminLamaDinonaktifkan ? `, akun lama ${EMAIL_ADMIN_LAMA} dinonaktifkan` : ""}. Masuk sebagai operator untuk memeriksa /operator, atau sebagai admin demo MI/MTs/MA/SMP untuk membuka tenant demonya.`;

  // Bila sesi saat ini milik akun lama yang baru dinonaktifkan, akhiri
  // sesi dan arahkan ke login dengan akun baru.
  if (session.email.toLowerCase() === EMAIL_ADMIN_LAMA) {
    await destroySession();
    redirect(`/login?sukses=${encodeURIComponent(pesanSukses)}`);
  }
  redirect(`${PATH}?sukses=${encodeURIComponent(pesanSukses)}`);
}
