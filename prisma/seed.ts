import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  EMAIL_ADMIN_DEMO,
  EMAIL_OPERATOR_AWAL,
  EMAIL_SISWA_DEMO,
  EMAIL_WALI_DEMO,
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
const adminEmail = process.env.SEED_ADMIN_EMAIL ?? EMAIL_ADMIN_DEMO;
const adminPassword = requiredPassword("SEED_ADMIN_PASSWORD");
const siswaEmail = process.env.SEED_SISWA_EMAIL ?? EMAIL_SISWA_DEMO;
const waliEmail = process.env.SEED_WALI_EMAIL ?? EMAIL_WALI_DEMO;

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

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      isAktif: true,
      passwordHash: await bcrypt.hash(adminPassword, 10),
    },
    create: {
      email: adminEmail,
      nama: "Admin Madrasah Demo",
      passwordHash: await bcrypt.hash(adminPassword, 10),
    },
  });

  // Tenant demo bersih + data contoh alur inti (idempoten).
  const { madrasah } = await siapkanTenantDemo(prisma, {
    adminUserId: admin.id,
    hashKataSandiPortal: await bcrypt.hash(adminPassword, 10),
    emailSiswa: siswaEmail,
    emailWali: waliEmail,
    perbaruiKataSandiPortal: true,
  });

  console.log("Seed selesai.");
  console.log(`Operator    : ${operator.email}`);
  console.log(`Admin demo  : ${admin.email} (${madrasah.nama})`);
  console.log(`Portal demo : ${siswaEmail} & ${waliEmail} (password SEED_ADMIN_PASSWORD)`);
  console.log("Password dari env SEED_*_PASSWORD.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
