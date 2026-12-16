"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireOperator, requireRole } from "@/lib/auth";
import { requireFitur, tenantPunyaFitur } from "@/lib/fitur";
import { catatAudit } from "@/lib/audit";
import {
  STATUS_DOMAIN_AKTIF,
  buatTokenVerifikasi,
  normalisasiDomain,
  periksaDnsTxt,
  validasiPengajuanDomain,
} from "@/lib/domain-khusus";

// Aksi Domain Khusus (fondasi). Admin/Kepala tenant mengajukan dan
// membuktikan kepemilikan lewat DNS TXT; operator mencatat domain
// tenant serta memverifikasi (hanya bila TXT cocok saat diperiksa
// ulang server-side), menolak, atau menonaktifkan. Operator tidak
// mengubah isi landing; operator bantuan tidak mengelola domain.

const PATH_TENANT = "/domain-khusus";
const PATH_OPERATOR = "/operator";

function gagalTenant(pesan: string): never {
  redirect(`${PATH_TENANT}?error=${encodeURIComponent(pesan)}`);
}
function selesaiTenant(pesan: string): never {
  revalidatePath(PATH_TENANT);
  redirect(`${PATH_TENANT}?sukses=${encodeURIComponent(pesan)}`);
}
function gagalOperator(pesan: string): never {
  redirect(`${PATH_OPERATOR}?error=${encodeURIComponent(pesan)}`);
}
function selesaiOperator(pesan: string): never {
  revalidatePath(PATH_OPERATOR);
  redirect(`${PATH_OPERATOR}?sukses=${encodeURIComponent(pesan)}`);
}
function teks(fd: FormData, k: string, maks = 1000): string {
  return String(fd.get(k) ?? "").trim().slice(0, maks);
}

async function sesiTenant() {
  const session = await requireRole(
    ["ADMIN_MADRASAH", "KEPALA_MADRASAH"],
    { larangBantuan: true },
  );
  await requireFitur(session.madrasahId, "DOMAIN_KHUSUS");
  return session;
}

/** Buat pengajuan domain setelah seluruh aturan lolos. */
async function buatPengajuan(params: {
  madrasahId: string;
  domainMentah: string;
  diajukanOlehId: string;
}): Promise<{ domain: string } | { pesan: string }> {
  const entitlementAktif = await tenantPunyaFitur(
    params.madrasahId,
    "DOMAIN_KHUSUS",
  );
  const normal = normalisasiDomain(params.domainMentah);
  const [sudahAda, jumlahAktif] = await Promise.all([
    normal.ok
      ? prisma.domainKhususMadrasah.findUnique({
          where: { domain: normal.domain },
          select: { id: true },
        })
      : Promise.resolve(null),
    prisma.domainKhususMadrasah.count({
      where: {
        madrasahId: params.madrasahId,
        status: { in: STATUS_DOMAIN_AKTIF },
      },
    }),
  ]);
  const hasil = validasiPengajuanDomain({
    entitlementAktif,
    domainMentah: params.domainMentah,
    domainSudahTerdaftar: Boolean(sudahAda),
    jumlahAktifTenant: jumlahAktif,
  });
  if (!hasil.ok) return { pesan: hasil.pesan };
  try {
    const baris = await prisma.domainKhususMadrasah.create({
      data: {
        madrasahId: params.madrasahId,
        domain: hasil.domain,
        tokenVerifikasi: buatTokenVerifikasi(),
        status: "DIAJUKAN",
        diajukanOlehId: params.diajukanOlehId,
      },
    });
    await catatAudit({
      madrasahId: params.madrasahId,
      userId: params.diajukanOlehId,
      aksi: "AJUKAN_DOMAIN_KHUSUS",
      entitas: "DomainKhususMadrasah",
      entitasId: baris.id,
      detail: { domain: hasil.domain },
    });
    return { domain: hasil.domain };
  } catch {
    // Balapan duplikat: unik domain di database adalah penjaga akhir.
    return { pesan: "Domain tersebut sudah terdaftar di platform." };
  }
}

/** Admin/Kepala tenant mengajukan domain khusus madrasahnya. */
export async function ajukanDomainKhusus(formData: FormData): Promise<void> {
  const session = await sesiTenant();
  const hasil = await buatPengajuan({
    madrasahId: session.madrasahId,
    domainMentah: teks(formData, "domain", 300),
    diajukanOlehId: session.userId,
  });
  if ("pesan" in hasil) gagalTenant(hasil.pesan);
  selesaiTenant(
    `Domain ${hasil.domain} diajukan. Pasang record TXT verifikasi sesuai instruksi di bawah, lalu tekan Periksa DNS.`,
  );
}

/** Operator mencatat domain khusus untuk sebuah tenant. */
export async function catatDomainKhususOperator(
  formData: FormData,
): Promise<void> {
  const session = await requireOperator();
  const madrasahId = teks(formData, "madrasahId", 100);
  const madrasah = await prisma.madrasah.findFirst({
    where: { id: madrasahId, deletedAt: null },
    select: { id: true, nama: true },
  });
  if (!madrasah) gagalOperator("Madrasah tidak ditemukan.");
  const hasil = await buatPengajuan({
    madrasahId: madrasah.id,
    domainMentah: teks(formData, "domain", 300),
    diajukanOlehId: session.userId,
  });
  if ("pesan" in hasil) gagalOperator(hasil.pesan);
  selesaiOperator(
    `Domain ${hasil.domain} dicatat untuk ${madrasah.nama}. Admin/Kepala madrasah memasang record TXT verifikasi dari halaman Domain Khusus mereka.`,
  );
}

/** Tenant menandai record TXT sudah dipasang (DIAJUKAN -> MENUNGGU_DNS). */
export async function tandaiDnsDipasang(formData: FormData): Promise<void> {
  const session = await sesiTenant();
  const id = teks(formData, "domainId", 100);
  const baris = await prisma.domainKhususMadrasah.findFirst({
    where: { id, madrasahId: session.madrasahId },
  });
  if (!baris) gagalTenant("Pengajuan domain tidak ditemukan.");
  if (baris.status !== "DIAJUKAN" && baris.status !== "MENUNGGU_DNS") {
    gagalTenant("Pengajuan domain ini tidak lagi menunggu DNS.");
  }
  await prisma.domainKhususMadrasah.update({
    where: { id: baris.id },
    data: { status: "MENUNGGU_DNS" },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "TANDAI_DNS_DOMAIN_KHUSUS",
    entitas: "DomainKhususMadrasah",
    entitasId: baris.id,
    detail: { domain: baris.domain },
  });
  selesaiTenant(
    "Ditandai menunggu DNS. Tekan Periksa DNS untuk memeriksa record TXT (propagasi dapat memakan waktu).",
  );
}

async function periksaDns(params: {
  domainId: string;
  madrasahId?: string;
  userId: string;
}): Promise<{ pesan: string; cocok: boolean }> {
  const baris = await prisma.domainKhususMadrasah.findFirst({
    where: {
      id: params.domainId,
      ...(params.madrasahId ? { madrasahId: params.madrasahId } : {}),
    },
  });
  if (!baris) return { pesan: "Pengajuan domain tidak ditemukan.", cocok: false };
  if (baris.status === "DITOLAK" || baris.status === "NONAKTIF") {
    return {
      pesan: "Pengajuan domain ini sudah ditolak/nonaktif.",
      cocok: false,
    };
  }
  const hasil = await periksaDnsTxt(baris.domain, baris.tokenVerifikasi);
  await prisma.domainKhususMadrasah.update({
    where: { id: baris.id },
    data: {
      terakhirDicekAt: new Date(),
      hasilCekTerakhir: hasil.pesan,
      // Pengajuan yang sudah dicek dianggap menunggu DNS sampai
      // operator memverifikasi; status terverifikasi tidak diturunkan.
      status:
        baris.status === "DIAJUKAN" ? "MENUNGGU_DNS" : baris.status,
    },
  });
  await catatAudit({
    madrasahId: baris.madrasahId,
    userId: params.userId,
    aksi: "PERIKSA_DNS_DOMAIN_KHUSUS",
    entitas: "DomainKhususMadrasah",
    entitasId: baris.id,
    detail: { domain: baris.domain, cocok: hasil.cocok },
  });
  return hasil;
}

/** Admin/Kepala tenant memeriksa record TXT domainnya. */
export async function periksaDnsDomainTenant(
  formData: FormData,
): Promise<void> {
  const session = await sesiTenant();
  const hasil = await periksaDns({
    domainId: teks(formData, "domainId", 100),
    madrasahId: session.madrasahId,
    userId: session.userId,
  });
  if (hasil.cocok) selesaiTenant(hasil.pesan);
  gagalTenant(hasil.pesan);
}

/** Operator memeriksa record TXT domain tenant. */
export async function periksaDnsDomainOperator(
  formData: FormData,
): Promise<void> {
  const session = await requireOperator();
  const hasil = await periksaDns({
    domainId: teks(formData, "domainId", 100),
    userId: session.userId,
  });
  if (hasil.cocok) selesaiOperator(hasil.pesan);
  gagalOperator(hasil.pesan);
}

/**
 * Operator memverifikasi domain. TXT diperiksa ulang server-side
 * saat itu juga; verifikasi hanya lolos bila cocok, dan wajib
 * disertai catatan/alasan peninjauan.
 */
export async function verifikasiDomainOperator(
  formData: FormData,
): Promise<void> {
  const session = await requireOperator();
  const id = teks(formData, "domainId", 100);
  const catatan = teks(formData, "catatan");
  if (!catatan) {
    gagalOperator("Isi catatan/alasan verifikasi terlebih dahulu.");
  }
  const baris = await prisma.domainKhususMadrasah.findUnique({
    where: { id },
    include: { madrasah: { select: { nama: true } } },
  });
  if (!baris) gagalOperator("Pengajuan domain tidak ditemukan.");
  if (baris.status === "TERVERIFIKASI") {
    gagalOperator("Domain ini sudah terverifikasi.");
  }
  if (baris.status === "DITOLAK" || baris.status === "NONAKTIF") {
    gagalOperator("Pengajuan domain ini sudah ditolak/nonaktif.");
  }
  if (!(await tenantPunyaFitur(baris.madrasahId, "DOMAIN_KHUSUS"))) {
    gagalOperator(
      "Entitlement Domain Khusus tenant ini tidak aktif; aktifkan dulu sebelum memverifikasi.",
    );
  }
  const hasil = await periksaDnsTxt(baris.domain, baris.tokenVerifikasi);
  await prisma.domainKhususMadrasah.update({
    where: { id: baris.id },
    data: { terakhirDicekAt: new Date(), hasilCekTerakhir: hasil.pesan },
  });
  if (!hasil.cocok) {
    gagalOperator(
      `Verifikasi ditolak: ${hasil.pesan} Domain belum ditandai terverifikasi.`,
    );
  }
  await prisma.domainKhususMadrasah.update({
    where: { id: baris.id },
    data: {
      status: "TERVERIFIKASI",
      verifiedAt: new Date(),
      catatan,
      ditinjauOlehId: session.userId,
      ditinjauAt: new Date(),
    },
  });
  await catatAudit({
    madrasahId: baris.madrasahId,
    userId: session.userId,
    aksi: "VERIFIKASI_DOMAIN_KHUSUS",
    entitas: "DomainKhususMadrasah",
    entitasId: baris.id,
    detail: { domain: baris.domain, catatan },
  });
  selesaiOperator(
    `Domain ${baris.domain} untuk ${baris.madrasah.nama} terverifikasi. Langkah berikutnya manual: tambahkan domain ini sebagai custom domain di project Vercel, beri tahu target CNAME/A persisnya ke madrasah, lalu aktifkan routing host.`,
  );
}

/** Operator menolak pengajuan domain dengan catatan wajib. */
export async function tolakDomainOperator(formData: FormData): Promise<void> {
  const session = await requireOperator();
  const id = teks(formData, "domainId", 100);
  const catatan = teks(formData, "catatan");
  if (!catatan) gagalOperator("Isi alasan penolakan terlebih dahulu.");
  const baris = await prisma.domainKhususMadrasah.findUnique({
    where: { id },
  });
  if (!baris) gagalOperator("Pengajuan domain tidak ditemukan.");
  if (baris.status === "TERVERIFIKASI") {
    gagalOperator(
      "Domain terverifikasi tidak ditolak; gunakan Nonaktifkan bila harus dihentikan.",
    );
  }
  if (baris.status === "DITOLAK" || baris.status === "NONAKTIF") {
    gagalOperator("Pengajuan domain ini sudah ditolak/nonaktif.");
  }
  await prisma.domainKhususMadrasah.update({
    where: { id: baris.id },
    data: {
      status: "DITOLAK",
      catatan,
      ditinjauOlehId: session.userId,
      ditinjauAt: new Date(),
    },
  });
  await catatAudit({
    madrasahId: baris.madrasahId,
    userId: session.userId,
    aksi: "TOLAK_DOMAIN_KHUSUS",
    entitas: "DomainKhususMadrasah",
    entitasId: baris.id,
    detail: { domain: baris.domain, catatan },
  });
  selesaiOperator(`Pengajuan domain ${baris.domain} ditolak.`);
}

/** Operator menonaktifkan domain (termasuk yang terverifikasi). */
export async function nonaktifkanDomainOperator(
  formData: FormData,
): Promise<void> {
  const session = await requireOperator();
  const id = teks(formData, "domainId", 100);
  const catatan = teks(formData, "catatan");
  if (!catatan) gagalOperator("Isi catatan penonaktifan terlebih dahulu.");
  const baris = await prisma.domainKhususMadrasah.findUnique({
    where: { id },
  });
  if (!baris) gagalOperator("Pengajuan domain tidak ditemukan.");
  if (baris.status === "NONAKTIF") {
    gagalOperator("Domain ini sudah nonaktif.");
  }
  await prisma.domainKhususMadrasah.update({
    where: { id: baris.id },
    data: {
      status: "NONAKTIF",
      catatan,
      ditinjauOlehId: session.userId,
      ditinjauAt: new Date(),
    },
  });
  await catatAudit({
    madrasahId: baris.madrasahId,
    userId: session.userId,
    aksi: "NONAKTIFKAN_DOMAIN_KHUSUS",
    entitas: "DomainKhususMadrasah",
    entitasId: baris.id,
    detail: { domain: baris.domain, catatan },
  });
  selesaiOperator(
    `Domain ${baris.domain} dinonaktifkan dan tidak lagi diarahkan ke tenant.`,
  );
}
