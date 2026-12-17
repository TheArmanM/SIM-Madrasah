import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  EMAIL_OPERATOR_AWAL,
  TENANT_DEMO,
  siapkanTenantDemo,
} from "../src/lib/demo-tenant";

const prisma = new PrismaClient();

// Password seed wajib diset lewat env agar tidak ada kredensial
// bawaan yang diketahui publik di repository ini.
function requiredPassword(name: string): string {
  const value = process.env[name];
  if (!value || value.length < 8) {
    throw new Error(`${name} wajib diset (minimal 8 karakter) sebelum seed.`);
  }
  return value;
}

const operatorEmail =
  process.env.SEED_OPERATOR_EMAIL ??
  process.env.SEED_SUPERADMIN_EMAIL ??
  EMAIL_OPERATOR_AWAL;
const operatorPassword = requiredPassword(
  process.env.SEED_OPERATOR_PASSWORD
    ? "SEED_OPERATOR_PASSWORD"
    : "SEED_SUPERADMIN_PASSWORD",
);
const adminPassword = requiredPassword("SEED_ADMIN_PASSWORD");

async function main() {
  // Operator platform: tidak menjadi anggota tenant mana pun dan tidak
  // dapat membuka isi data madrasah tanpa izin bantuan sementara.
  // Menjalankan seed ulang menyamakan kata sandinya dengan env.
  const operator = await prisma.user.upsert({
    where: { email: operatorEmail },
    update: {
      isOperator: true,
      isAktif: true,
      nama: "Operator Platform",
      passwordHash: await bcrypt.hash(operatorPassword, 10),
    },
    create: {
      email: operatorEmail,
      nama: "Operator Platform",
      passwordHash: await bcrypt.hash(operatorPassword, 10),
      isOperator: true,
    },
  });

  // Empat tenant demo (MI, MTs, MA, SMP) + data contoh alur inti
  // (idempoten). Menjalankan seed ulang menyamakan kata sandi admin dan
  // portal demo dengan SEED_ADMIN_PASSWORD.
  for (const konfigurasi of TENANT_DEMO) {
    const admin = await prisma.user.upsert({
      where: { email: konfigurasi.emailAdmin },
      update: {
        isAktif: true,
        nama: konfigurasi.namaAdmin,
        passwordHash: await bcrypt.hash(adminPassword, 10),
      },
      create: {
        email: konfigurasi.emailAdmin,
        nama: konfigurasi.namaAdmin,
        passwordHash: await bcrypt.hash(adminPassword, 10),
      },
    });
    const { madrasah } = await siapkanTenantDemo(
      prisma,
      {
        adminUserId: admin.id,
        hashKataSandiPortal: await bcrypt.hash(adminPassword, 10),
        perbaruiKataSandiPortal: true,
        hashKataSandiRole: await bcrypt.hash(adminPassword, 10),
        perbaruiKataSandiRole: true,
      },
      konfigurasi,
    );
    console.log(
      `Admin demo ${konfigurasi.kodeJenjang}: ${admin.email} (${madrasah.nama}, portal ${konfigurasi.emailSiswa} & ${konfigurasi.emailWali})`,
    );
  }

  console.log("Seed selesai.");
  console.log(`Operator    : ${operator.email}`);
  console.log("Password admin/portal demo dari SEED_ADMIN_PASSWORD.");
  console.log("Password dari env SEED_*_PASSWORD.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
