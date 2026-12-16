"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { StatusLangganan } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  requireOperator,
  requireRole,
  requireSession,
} from "@/lib/auth";
import { catatAudit } from "@/lib/audit";
import { dataJenjangTenant, JENJANG_STANDAR, parseKodeJenjang } from "@/lib/jenjang";

// Model hybrid: operator platform terbatas, izin bantuan sementara,
// status langganan, dan permintaan penghapusan tenant.

const DURASI_IZIN_JAM = [1, 4, 24, 72];
const MASA_TENGGANG_HAPUS_HARI = 30;

/** Operator mengatur status langganan; data tenant tidak dihapus. */
export async function ubahStatusLangganan(formData: FormData): Promise<void> {
  const session = await requireOperator();
  const madrasahId = String(formData.get("madrasahId") ?? "");
  const status = String(formData.get("status") ?? "") as StatusLangganan;
  if (!["UJI_COBA", "AKTIF", "NONAKTIF"].includes(status)) {
    redirect("/operator?error=" + encodeURIComponent("Status tidak dikenal."));
  }
  const madrasah = await prisma.madrasah.findFirst({
    where: { id: madrasahId, deletedAt: null },
  });
  if (!madrasah) {
    redirect("/operator?error=" + encodeURIComponent("Madrasah tidak ditemukan."));
  }
  if (madrasah.hapusDimintaAt && status !== "NONAKTIF") {
    redirect(
      "/operator?error=" +
        encodeURIComponent(
          "Madrasah ini sedang dalam masa tenggang penghapusan. Pengaktifan kembali hanya bisa dilakukan madrasah dengan membatalkan permintaan hapusnya.",
        ),
    );
  }
  await prisma.madrasah.update({
    where: { id: madrasah.id },
    data: { statusLangganan: status, isAktif: status !== "NONAKTIF" },
  });
  await catatAudit({
    madrasahId: madrasah.id,
    userId: session.userId,
    aksi: "UBAH_STATUS_LANGGANAN",
    entitas: "Madrasah",
    entitasId: madrasah.id,
    detail: { dari: madrasah.statusLangganan, ke: status },
  });
  revalidatePath("/operator");
  redirect(
    "/operator?sukses=" +
      encodeURIComponent(`Status langganan ${madrasah.nama} diubah menjadi ${status}.`),
  );
}

/** Admin/Kepala Madrasah memberi izin bantuan berbatas waktu ke operator. */
export async function beriIzinBantuan(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH"], {
    izinkanNonaktif: true,
    larangBantuan: true,
  });
  const operatorUserId = String(formData.get("operatorUserId") ?? "");
  const durasiJam = Number(formData.get("durasiJam") ?? 0);
  const alasan = String(formData.get("alasan") ?? "").trim();
  const gagal = (pesan: string): never =>
    redirect(`/privasi-data?error=${encodeURIComponent(pesan)}`);

  if (!DURASI_IZIN_JAM.includes(durasiJam)) gagal("Durasi izin tidak valid.");
  if (alasan.length < 5) gagal("Alasan bantuan wajib diisi (minimal 5 karakter).");
  const operator = await prisma.user.findFirst({
    where: { id: operatorUserId, isOperator: true, isAktif: true, deletedAt: null },
  });
  if (!operator) redirect("/privasi-data?error=" + encodeURIComponent("Operator tidak ditemukan."));

  const sekarang = new Date();
  const berakhirAt = new Date(sekarang.getTime() + durasiJam * 60 * 60 * 1000);
  const izin = await prisma.izinAksesBantuan.create({
    data: {
      madrasahId: session.madrasahId,
      operatorUserId: operator.id,
      diberikanOlehId: session.userId,
      alasan,
      mulaiAt: sekarang,
      berakhirAt,
    },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "IZIN_BANTUAN_DIBERIKAN",
    entitas: "IzinAksesBantuan",
    entitasId: izin.id,
    detail: {
      operator: operator.email,
      alasan,
      berakhirAt: berakhirAt.toISOString(),
    },
  });
  revalidatePath("/privasi-data");
  redirect(
    "/privasi-data?sukses=" +
      encodeURIComponent(
        `Izin bantuan untuk ${operator.nama} aktif sampai ${berakhirAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB.`,
      ),
  );
}

/** Admin/Kepala Madrasah mencabut izin bantuan; akses operator langsung putus. */
export async function cabutIzinBantuan(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH"], {
    izinkanNonaktif: true,
    larangBantuan: true,
  });
  const izinId = String(formData.get("izinId") ?? "");
  const izin = await prisma.izinAksesBantuan.findFirst({
    where: { id: izinId, madrasahId: session.madrasahId, dicabutAt: null },
    include: { operator: { select: { email: true, nama: true } } },
  });
  if (!izin) {
    redirect("/privasi-data?error=" + encodeURIComponent("Izin tidak ditemukan."));
  }
  await prisma.izinAksesBantuan.update({
    where: { id: izin.id },
    data: { dicabutAt: new Date(), dicabutOlehId: session.userId },
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "IZIN_BANTUAN_DICABUT",
    entitas: "IzinAksesBantuan",
    entitasId: izin.id,
    detail: { operator: izin.operator.email },
  });
  revalidatePath("/privasi-data");
  redirect(
    "/privasi-data?sukses=" +
      encodeURIComponent(`Izin bantuan ${izin.operator.nama} sudah dicabut.`),
  );
}

/** Operator masuk tenant hanya dengan izin bantuan yang masih aktif. */
export async function masukTenantBantuan(formData: FormData): Promise<void> {
  const session = await requireOperator();
  const izinId = String(formData.get("izinId") ?? "");
  const sekarang = new Date();
  const izin = await prisma.izinAksesBantuan.findFirst({
    where: {
      id: izinId,
      operatorUserId: session.userId,
      dicabutAt: null,
      mulaiAt: { lte: sekarang },
      berakhirAt: { gt: sekarang },
      madrasah: { deletedAt: null },
    },
    include: { madrasah: { select: { id: true, nama: true, statusLangganan: true } } },
  });
  if (!izin) {
    redirect(
      "/operator?error=" +
        encodeURIComponent("Izin bantuan tidak aktif atau sudah berakhir."),
    );
  }
  await createSession({
    userId: session.userId,
    email: session.email,
    nama: session.nama,
    isOperator: true,
    madrasahId: izin.madrasah.id,
    madrasahNama: izin.madrasah.nama,
    role: "ADMIN_MADRASAH",
    aksesBantuanId: izin.id,
    statusLangganan: izin.madrasah.statusLangganan,
  });
  await catatAudit({
    madrasahId: izin.madrasah.id,
    userId: session.userId,
    aksi: "AKSES_BANTUAN_MASUK",
    entitas: "IzinAksesBantuan",
    entitasId: izin.id,
    detail: { berakhirAt: izin.berakhirAt.toISOString() },
  });
  redirect("/dashboard");
}

/** Operator keluar dari konteks tenant bantuan kembali ke konsol operator. */
export async function keluarTenantBantuan(): Promise<void> {
  const session = await requireSession();
  if (session.aksesBantuanId && session.madrasahId) {
    await catatAudit({
      madrasahId: session.madrasahId,
      userId: session.userId,
      aksi: "AKSES_BANTUAN_KELUAR",
      entitas: "IzinAksesBantuan",
      entitasId: session.aksesBantuanId,
    });
  }
  await createSession({
    userId: session.userId,
    email: session.email,
    nama: session.nama,
    isOperator: session.isOperator,
  });
  redirect(session.isOperator ? "/operator" : "/dashboard");
}

/**
 * Permintaan penghapusan tenant oleh otoritas madrasah sendiri.
 * Konfirmasi kuat: kata sandi + ketik slug. Tenant langsung nonaktif,
 * data dipertahankan selama masa tenggang 30 hari dan permintaan dapat
 * dibatalkan madrasah. Penghapusan permanen hanya sesudah tenggang lewat.
 */
export async function mintaHapusTenant(formData: FormData): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH"], {
    izinkanNonaktif: true,
    larangBantuan: true,
  });
  const password = String(formData.get("password") ?? "");
  const konfirmasiSlug = String(formData.get("konfirmasiSlug") ?? "").trim();
  const gagal = (pesan: string): never =>
    redirect(`/privasi-data?error=${encodeURIComponent(pesan)}`);

  const [user, madrasah] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.userId } }),
    prisma.madrasah.findUnique({ where: { id: session.madrasahId } }),
  ]);
  if (!user || !madrasah || madrasah.deletedAt) redirect("/privasi-data?error=" + encodeURIComponent("Data tidak ditemukan."));
  if (madrasah.hapusDimintaAt) gagal("Permintaan penghapusan sudah tercatat.");
  if (konfirmasiSlug !== madrasah.slug) {
    gagal("Slug konfirmasi tidak sama. Penghapusan dibatalkan.");
  }
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    gagal("Kata sandi salah. Penghapusan dibatalkan.");
  }

  const sekarang = new Date();
  const terjadwal = new Date(
    sekarang.getTime() + MASA_TENGGANG_HAPUS_HARI * 24 * 60 * 60 * 1000,
  );
  await prisma.$transaction([
    prisma.madrasah.update({
      where: { id: madrasah.id },
      data: {
        statusSebelumPenghapusan: madrasah.statusLangganan,
        statusLangganan: "NONAKTIF",
        isAktif: false,
        hapusDimintaAt: sekarang,
        hapusTerjadwalAt: terjadwal,
        hapusDimintaOlehId: session.userId,
      },
    }),
    // Semua izin bantuan dicabut saat penghapusan diminta.
    prisma.izinAksesBantuan.updateMany({
      where: { madrasahId: madrasah.id, dicabutAt: null },
      data: { dicabutAt: sekarang, dicabutOlehId: session.userId },
    }),
  ]);
  await catatAudit({
    madrasahId: madrasah.id,
    userId: session.userId,
    aksi: "PENGHAPUSAN_TENANT_DIMINTA",
    entitas: "Madrasah",
    entitasId: madrasah.id,
    detail: { hapusTerjadwalAt: terjadwal.toISOString() },
  });
  revalidatePath("/privasi-data");
  redirect(
    "/privasi-data?sukses=" +
      encodeURIComponent(
        `Permintaan penghapusan tercatat. Data dipertahankan sampai ${terjadwal.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })} dan masih dapat dibatalkan sebelum tanggal itu.`,
      ),
  );
}

/** Madrasah membatalkan permintaan penghapusan selama masa tenggang. */
export async function batalkanHapusTenant(): Promise<void> {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH"], {
    izinkanNonaktif: true,
    larangBantuan: true,
  });
  const madrasah = await prisma.madrasah.findUnique({
    where: { id: session.madrasahId },
  });
  if (!madrasah?.hapusDimintaAt) {
    redirect(
      "/privasi-data?error=" +
        encodeURIComponent("Tidak ada permintaan penghapusan aktif."),
    );
  }
  const statusPulih = madrasah.statusSebelumPenghapusan ?? "UJI_COBA";
  await prisma.madrasah.update({
    where: { id: madrasah.id },
    data: {
      statusLangganan: statusPulih,
      isAktif: statusPulih !== "NONAKTIF",
      hapusDimintaAt: null,
      hapusTerjadwalAt: null,
      hapusDimintaOlehId: null,
      statusSebelumPenghapusan: null,
    },
  });
  await catatAudit({
    madrasahId: madrasah.id,
    userId: session.userId,
    aksi: "PENGHAPUSAN_TENANT_DIBATALKAN",
    entitas: "Madrasah",
    entitasId: madrasah.id,
  });
  revalidatePath("/privasi-data");
  redirect(
    "/privasi-data?sukses=" +
      encodeURIComponent("Permintaan penghapusan dibatalkan. Tenant dipulihkan."),
  );
}

/**
 * Penghapusan permanen oleh operator HANYA untuk tenant yang sudah
 * meminta hapus sendiri dan masa tenggangnya lewat, dengan konfirmasi
 * slug. Operator tidak dapat menghapus tenant sepihak.
 */
export async function hapusTenantPermanen(formData: FormData): Promise<void> {
  const session = await requireOperator();
  const madrasahId = String(formData.get("madrasahId") ?? "");
  const konfirmasiSlug = String(formData.get("konfirmasiSlug") ?? "").trim();
  const madrasah = await prisma.madrasah.findFirst({
    where: { id: madrasahId, deletedAt: null },
  });
  const gagal = (pesan: string): never =>
    redirect(`/operator?error=${encodeURIComponent(pesan)}`);
  if (!madrasah) redirect("/operator?error=" + encodeURIComponent("Madrasah tidak ditemukan."));
  if (!madrasah.hapusDimintaAt || !madrasah.hapusTerjadwalAt) {
    redirect("/operator?error=" + encodeURIComponent("Tenant ini tidak pernah meminta penghapusan. Penghapusan ditolak."));
  }
  if (madrasah.hapusTerjadwalAt! > new Date()) {
    gagal("Masa tenggang penghapusan belum lewat. Penghapusan ditolak.");
  }
  if (konfirmasiSlug !== madrasah.slug) {
    gagal("Slug konfirmasi tidak sama. Penghapusan ditolak.");
  }
  await catatAudit({
    madrasahId: madrasah.id,
    userId: session.userId,
    aksi: "PENGHAPUSAN_TENANT_PERMANEN",
    entitas: "Madrasah",
    entitasId: madrasah.id,
    detail: {
      nama: madrasah.nama,
      slug: madrasah.slug,
      hapusDimintaAt: madrasah.hapusDimintaAt!.toISOString(),
    },
  });
  // Cascade menghapus seluruh data tenant; akun pengguna tetap ada karena
  // dapat menjadi anggota madrasah lain. Audit log dipertahankan
  // (madrasahId menjadi null) sebagai bukti proses.
  await prisma.madrasah.delete({ where: { id: madrasah.id } });
  revalidatePath("/operator");
  redirect(
    "/operator?sukses=" +
      encodeURIComponent(`Tenant ${madrasah.nama} sudah dihapus permanen.`),
  );
}

function slugifyMadrasah(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/**
 * Operator menentukan jenjang aktif tenant. Admin madrasah tidak dapat
 * mengubahnya. Menonaktifkan jenjang yang masih dipakai rombel tahun
 * ajaran aktif, siswa aktif, atau gelombang PPDB aktif ditolak agar
 * data tidak yatim; data historis tidak pernah dihapus di sini.
 */
export async function ubahJenjangMadrasah(formData: FormData): Promise<void> {
  const session = await requireOperator();
  const madrasahId = String(formData.get("madrasahId") ?? "");
  const dipilih = parseKodeJenjang(formData.getAll("jenjang"));
  const gagal = (pesan: string): never =>
    redirect(`/operator?error=${encodeURIComponent(pesan)}`);
  if (dipilih.length === 0) gagal("Pilih minimal satu jenjang aktif.");
  const madrasah = await prisma.madrasah.findFirst({
    where: { id: madrasahId, deletedAt: null },
    include: { jenjang: { where: { deletedAt: null } } },
  });
  if (!madrasah) redirect("/operator?error=" + encodeURIComponent("Madrasah tidak ditemukan."));

  const akanNonaktif = madrasah.jenjang.filter(
    (j) => j.isAktif && !dipilih.includes(j.kode as (typeof dipilih)[number]),
  );
  for (const jenjang of akanNonaktif) {
    const [rombelAktif, siswaAktif, gelombangAktif] = await Promise.all([
      prisma.rombel.count({
        where: {
          madrasahId: madrasah.id,
          deletedAt: null,
          tingkat: { jenjangId: jenjang.id },
          tahunAjaran: { isAktif: true, deletedAt: null },
        },
      }),
      prisma.penempatanSiswa.count({
        where: {
          madrasahId: madrasah.id,
          rombel: { deletedAt: null, tingkat: { jenjangId: jenjang.id } },
          siswa: { deletedAt: null, status: "AKTIF" },
        },
      }),
      prisma.gelombangPPDB.count({
        where: { madrasahId: madrasah.id, jenjangId: jenjang.id, isAktif: true },
      }),
    ]);
    if (rombelAktif > 0 || siswaAktif > 0 || gelombangAktif > 0) {
      gagal(
        `Jenjang ${jenjang.kode} ${madrasah.nama} belum dapat dinonaktifkan: masih ada ${rombelAktif} rombel tahun ajaran aktif, ${siswaAktif} siswa aktif, dan ${gelombangAktif} gelombang PPDB aktif. Selesaikan/pindahkan data aktif itu dulu; data historis tidak dihapus.`,
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const j of JENJANG_STANDAR) {
      await tx.jenjang.upsert({
        where: { madrasahId_kode: { madrasahId: madrasah.id, kode: j.kode } },
        update: { nama: j.nama, urutan: j.urutan, isAktif: dipilih.includes(j.kode), deletedAt: null },
        create: {
          madrasahId: madrasah.id,
          kode: j.kode,
          nama: j.nama,
          urutan: j.urutan,
          isAktif: dipilih.includes(j.kode),
        },
      });
    }
    await tx.madrasah.update({
      where: { id: madrasah.id },
      data: { jenjangDiminta: dipilih, jenjangDikonfirmasi: true },
    });
  });
  await catatAudit({
    madrasahId: madrasah.id,
    userId: session.userId,
    aksi: "JENJANG_AKTIF_DIUBAH_OPERATOR",
    entitas: "Madrasah",
    entitasId: madrasah.id,
    detail: { jenjangAktif: dipilih },
  });
  revalidatePath("/operator");
  redirect(
    "/operator?sukses=" +
      encodeURIComponent(
        `Jenjang aktif ${madrasah.nama}: ${dipilih.join(", ")}. Admin madrasah hanya melihat jenjang tersebut.`,
      ),
  );
}

/**
 * Operator menambahkan madrasah baru: tenant + jenjang aktif pilihan
 * operator + admin
 * awal. Admin baru menerima tautan undangan sekali pakai untuk mengatur
 * kata sandinya sendiri; operator tidak mengetahui kata sandi admin.
 * Fitur inti sama untuk semua; add-on awal dipilih lewat entitlement.
 */
export async function tambahMadrasahOperator(
  formData: FormData,
): Promise<void> {
  const session = await requireOperator();
  const namaMadrasah = String(formData.get("namaMadrasah") ?? "").trim();
  const slugInput = String(formData.get("slug") ?? "").trim();
  const npsn = String(formData.get("npsn") ?? "").trim() || null;
  const namaAdmin = String(formData.get("namaAdmin") ?? "").trim();
  const emailAdmin = String(formData.get("emailAdmin") ?? "")
    .trim()
    .toLowerCase();
  const status = String(formData.get("status") ?? "UJI_COBA") as StatusLangganan;
  const jenjangDipilih = parseKodeJenjang(formData.getAll("jenjang"));
  const fiturDipilih = formData
    .getAll("fitur")
    .map(String)
    .filter((kode) =>
      ["PERPUSTAKAAN", "INVENTARIS", "PERSURATAN"].includes(kode),
    );
  const gagal = (pesan: string): never =>
    redirect(`/operator?error=${encodeURIComponent(pesan)}`);

  if (!namaMadrasah || !namaAdmin || !emailAdmin.includes("@")) {
    gagal("Nama madrasah, nama admin, dan email admin wajib diisi dengan benar.");
  }
  if (jenjangDipilih.length === 0) {
    gagal("Pilih minimal satu jenjang aktif untuk madrasah ini.");
  }
  if (!["UJI_COBA", "AKTIF", "NONAKTIF"].includes(status)) {
    gagal("Status langganan tidak dikenal.");
  }
  let slug = slugifyMadrasah(slugInput || namaMadrasah) || "madrasah";
  if (await prisma.madrasah.findUnique({ where: { slug } })) {
    if (slugInput) gagal(`Slug ${slug} sudah dipakai madrasah lain.`);
    slug = `${slug}-${Math.random().toString(36).slice(2, 7)}`;
  }
  if (npsn && (await prisma.madrasah.findUnique({ where: { npsn } }))) {
    gagal(`NPSN ${npsn} sudah terdaftar.`);
  }

  const { randomBytes, createHash } = await import("node:crypto");
  const tokenUndangan = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(tokenUndangan).digest("hex");

  const hasil = await prisma.$transaction(async (tx) => {
    const madrasah = await tx.madrasah.create({
      data: {
        nama: namaMadrasah,
        slug,
        npsn,
        statusLangganan: status,
        isAktif: status !== "NONAKTIF",
        jenjangDiminta: jenjangDipilih,
        jenjangDikonfirmasi: true,
      },
    });
    await tx.jenjang.createMany({ data: dataJenjangTenant(madrasah.id, jenjangDipilih) });
    if (fiturDipilih.length > 0) {
      await tx.madrasahFitur.createMany({
        data: fiturDipilih.map((kode) => ({
          madrasahId: madrasah.id,
          kode,
          isAktif: true,
          diaktifkanOlehId: session.userId,
          diaktifkanAt: new Date(),
        })),
      });
    }
    const adminLama = await tx.user.findUnique({
      where: { email: emailAdmin },
    });
    const admin =
      adminLama ??
      (await tx.user.create({
        data: {
          email: emailAdmin,
          nama: namaAdmin,
          // Kata sandi acak yang tidak diketahui siapa pun; admin mengatur
          // kata sandinya sendiri lewat tautan undangan.
          passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 10),
        },
      }));
    await tx.membership.upsert({
      where: {
        userId_madrasahId_role: {
          userId: admin.id,
          madrasahId: madrasah.id,
          role: "ADMIN_MADRASAH",
        },
      },
      update: { isAktif: true },
      create: {
        userId: admin.id,
        madrasahId: madrasah.id,
        role: "ADMIN_MADRASAH",
      },
    });
    if (!adminLama) {
      await tx.undanganAdmin.create({
        data: {
          madrasahId: madrasah.id,
          userId: admin.id,
          tokenHash,
          berakhirAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });
    }
    return { madrasah, adminBaru: !adminLama };
  });

  await catatAudit({
    madrasahId: hasil.madrasah.id,
    userId: session.userId,
    aksi: "MADRASAH_DITAMBAHKAN_OPERATOR",
    entitas: "Madrasah",
    entitasId: hasil.madrasah.id,
    detail: {
      slug: hasil.madrasah.slug,
      statusLangganan: status,
      fiturTambahan: fiturDipilih,
      jenjangAktif: jenjangDipilih,
      adminBaru: hasil.adminBaru,
    },
  });
  revalidatePath("/operator");

  if (hasil.adminBaru) {
    // Tautan undangan ditampilkan sekali ke operator lewat cookie flash
    // httpOnly berumur pendek, bukan lewat URL.
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();
    cookieStore.set(
      "sim_undangan_admin",
      JSON.stringify({
        madrasah: hasil.madrasah.nama,
        email: emailAdmin,
        tautan: `/undangan/${tokenUndangan}`,
      }),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/operator",
        maxAge: 10 * 60,
      },
    );
  }
  redirect(
    "/operator?sukses=" +
      encodeURIComponent(
        hasil.adminBaru
          ? `Madrasah ${hasil.madrasah.nama} dibuat. Salin tautan undangan admin di bawah ini dan kirim ke ${emailAdmin} (berlaku 7 hari, sekali pakai).`
          : `Madrasah ${hasil.madrasah.nama} dibuat dan akun ${emailAdmin} yang sudah ada dijadikan Admin Madrasah.`,
      ),
  );
}

/** Operator mengaktifkan/menonaktifkan fitur tambahan berbayar per tenant. */
export async function ubahFiturMadrasah(formData: FormData): Promise<void> {
  const session = await requireOperator();
  const madrasahId = String(formData.get("madrasahId") ?? "");
  const kode = String(formData.get("kode") ?? "");
  const aktif = String(formData.get("aktif") ?? "") === "1";
  const { fiturDariKode } = await import("@/lib/fitur");
  const fitur = fiturDariKode(kode);
  if (!fitur) {
    redirect("/operator?error=" + encodeURIComponent("Fitur tidak dikenal."));
  }
  const madrasah = await prisma.madrasah.findFirst({
    where: { id: madrasahId, deletedAt: null },
  });
  if (!madrasah) {
    redirect("/operator?error=" + encodeURIComponent("Madrasah tidak ditemukan."));
  }
  const sekarang = new Date();
  await prisma.madrasahFitur.upsert({
    where: { madrasahId_kode: { madrasahId: madrasah.id, kode } },
    update: {
      isAktif: aktif,
      diaktifkanOlehId: aktif ? session.userId : undefined,
      diaktifkanAt: aktif ? sekarang : undefined,
      dinonaktifkanAt: aktif ? null : sekarang,
    },
    create: {
      madrasahId: madrasah.id,
      kode,
      isAktif: aktif,
      diaktifkanOlehId: aktif ? session.userId : null,
      diaktifkanAt: aktif ? sekarang : null,
      dinonaktifkanAt: aktif ? null : sekarang,
    },
  });
  await catatAudit({
    madrasahId: madrasah.id,
    userId: session.userId,
    aksi: aktif ? "FITUR_TAMBAHAN_DIAKTIFKAN" : "FITUR_TAMBAHAN_DINONAKTIFKAN",
    entitas: "MadrasahFitur",
    entitasId: kode,
    detail: { fitur: fitur.nama },
  });
  revalidatePath("/operator");
  redirect(
    "/operator?sukses=" +
      encodeURIComponent(
        `Fitur ${fitur.nama} untuk ${madrasah.nama} ${aktif ? "diaktifkan" : "dinonaktifkan"}.`,
      ),
  );
}
