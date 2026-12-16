"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import type { JenisKas, MetodePembayaran, PeriodeTagihan } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";
import { parseTanggal } from "@/lib/kegiatan";
import {
  formatRupiah,
  METODE_LIST,
  nomorKwitansiBerikutnya,
  PERIODE_LIST,
  ROLE_TULIS_KEUANGAN,
  sisaTagihan,
  tentukanStatus,
  totalTerbayar,
} from "@/lib/keuangan";
import { notifikasiUntukSiswa } from "@/lib/notifikasi";
import {
  buatAntreanPembayaranDiterima,
  whatsappAktif,
} from "@/lib/antrean-whatsapp";

function gagal(path: string, pesan: string): never {
  const pemisah = path.includes("?") ? "&" : "?";
  redirect(`${path}${pemisah}error=${encodeURIComponent(pesan)}`);
}

function selesai(path: string, pesan: string): never {
  const pemisah = path.includes("?") ? "&" : "?";
  revalidatePath(path.split("?")[0]);
  revalidatePath("/keuangan");
  redirect(`${path}${pemisah}sukses=${encodeURIComponent(pesan)}`);
}

function teks(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function teksOpsional(formData: FormData, key: string): string | null {
  const v = teks(formData, key);
  return v === "" ? null : v;
}

/** Parse rupiah dari input; menerima pemisah ribuan titik. Null bila kosong. */
function rupiahOpsional(formData: FormData, key: string): number | null {
  const mentah = teks(formData, key).replace(/[.\s]/g, "");
  if (mentah === "") return null;
  const nilai = Number(mentah);
  return Number.isInteger(nilai) ? nilai : Number.NaN;
}

export async function buatJenisTagihan(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_KEUANGAN);
  const madrasahId = session.madrasahId;
  const path = "/keuangan/jenis";
  const nama = teks(formData, "nama");
  const nominalDefault = rupiahOpsional(formData, "nominalDefault");
  const periode = teks(formData, "periode") as PeriodeTagihan;

  if (!nama) gagal(path, "Nama jenis tagihan wajib diisi.");
  if (nominalDefault === null || Number.isNaN(nominalDefault) || nominalDefault < 0) {
    gagal(path, "Nominal default harus bilangan bulat rupiah, minimal 0.");
  }
  if (!PERIODE_LIST.includes(periode)) gagal(path, "Periode tidak valid.");

  try {
    const dibuat = await prisma.jenisTagihan.create({
      data: {
        madrasahId,
        nama,
        deskripsi: teksOpsional(formData, "deskripsi"),
        nominalDefault,
        periode,
        isAktif: formData.get("isAktif") === "on",
      },
    });
    await catatAudit({
      madrasahId,
      userId: session.userId,
      aksi: "BUAT",
      entitas: "JenisTagihan",
      entitasId: dibuat.id,
      detail: { nama, nominalDefault, periode },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      gagal(path, `Jenis tagihan "${nama}" sudah ada.`);
    }
    throw e;
  }
  selesai(path, `Jenis tagihan ${nama} dibuat.`);
}

export async function buatTagihanMassal(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_KEUANGAN);
  const madrasahId = session.madrasahId;
  const path = "/keuangan/tagihan";
  const rombelId = teks(formData, "rombelId");
  const jenisTagihanId = teks(formData, "jenisTagihanId");
  const periodeLabel = teks(formData, "periodeLabel");
  const nominalInput = rupiahOpsional(formData, "nominal");
  const diskon = rupiahOpsional(formData, "diskon") ?? 0;
  const jatuhTempoMentah = teks(formData, "jatuhTempo");
  const jatuhTempo = jatuhTempoMentah ? parseTanggal(jatuhTempoMentah) : null;

  if (!periodeLabel) gagal(path, "Label periode wajib diisi, contoh Desember 2026.");
  if (nominalInput !== null && (Number.isNaN(nominalInput) || nominalInput < 0)) {
    gagal(path, "Nominal harus bilangan bulat rupiah, minimal 0.");
  }
  if (Number.isNaN(diskon) || diskon < 0) {
    gagal(path, "Diskon harus bilangan bulat rupiah, minimal 0.");
  }
  if (jatuhTempoMentah && !jatuhTempo) gagal(path, "Tanggal jatuh tempo tidak valid.");

  const [rombel, jenis] = await Promise.all([
    prisma.rombel.findFirst({
      where: { id: rombelId, madrasahId, deletedAt: null },
    }),
    prisma.jenisTagihan.findFirst({
      where: { id: jenisTagihanId, madrasahId, deletedAt: null },
    }),
  ]);
  if (!rombel || !jenis) gagal(path, "Rombel atau jenis tagihan tidak valid.");

  const nominal = nominalInput ?? jenis.nominalDefault;
  if (diskon > nominal) gagal(path, "Diskon tidak boleh melebihi nominal.");

  const penempatan = await prisma.penempatanSiswa.findMany({
    where: {
      madrasahId,
      rombelId: rombel.id,
      tahunAjaranId: rombel.tahunAjaranId,
      siswa: { status: "AKTIF", deletedAt: null },
    },
    select: { siswaId: true },
  });
  if (penempatan.length === 0) {
    gagal(path, `Belum ada siswa aktif di rombel ${rombel.nama}.`);
  }

  const hasil = await prisma.tagihan.createMany({
    data: penempatan.map((p) => ({
      madrasahId,
      siswaId: p.siswaId,
      jenisTagihanId: jenis.id,
      tahunAjaranId: rombel.tahunAjaranId,
      periodeLabel,
      nominal,
      diskon,
      jatuhTempo,
      status: tentukanStatus(nominal, diskon, 0),
    })),
    skipDuplicates: true,
  });
  const dilewati = penempatan.length - hasil.count;
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "BUAT_MASSAL",
    entitas: "Tagihan",
    detail: {
      rombel: rombel.nama,
      jenis: jenis.nama,
      periodeLabel,
      dibuat: hasil.count,
      dilewati,
    },
  });
  selesai(
    path,
    `Tagihan ${jenis.nama} ${periodeLabel} untuk rombel ${rombel.nama}: ${hasil.count} dibuat, ${dilewati} dilewati (sudah ada).`,
  );
}

export async function bayarTagihan(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_KEUANGAN);
  const madrasahId = session.madrasahId;
  const tagihanId = teks(formData, "tagihanId");
  const path = `/keuangan/tagihan/${tagihanId}`;
  const tanggal = parseTanggal(teks(formData, "tanggal"));
  const jumlah = rupiahOpsional(formData, "jumlah");
  const metode = teks(formData, "metode") as MetodePembayaran;

  if (!tanggal) gagal(path, "Tanggal pembayaran tidak valid.");
  if (jumlah === null || Number.isNaN(jumlah) || jumlah <= 0) {
    gagal(path, "Jumlah pembayaran harus lebih dari 0.");
  }
  if (!METODE_LIST.includes(metode)) gagal(path, "Metode pembayaran tidak valid.");

  const tagihan = await prisma.tagihan.findFirst({
    where: { id: tagihanId, madrasahId },
    include: {
      siswa: { select: { nama: true } },
      jenisTagihan: { select: { nama: true } },
      pembayaran: { select: { jumlah: true, voidedAt: true } },
    },
  });
  if (!tagihan) gagal("/keuangan/tagihan", "Tagihan tidak ditemukan.");
  if (tagihan.status === "BATAL") gagal(path, "Tagihan ini sudah dibatalkan.");
  const sisa = sisaTagihan(tagihan);
  if (sisa <= 0) gagal(path, "Tagihan ini sudah lunas.");
  if (jumlah > sisa) {
    gagal(path, `Jumlah melebihi sisa tagihan (${sisa.toLocaleString("id-ID")}).`);
  }

  let nomorKwitansi = "";
  for (let percobaan = 0; percobaan < 5; percobaan++) {
    nomorKwitansi = await nomorKwitansiBerikutnya(
      madrasahId,
      tanggal.getUTCFullYear(),
    );
    try {
      await prisma.$transaction(async (tx) => {
        const pembayaran = await tx.pembayaran.create({
          data: {
            madrasahId,
            tagihanId: tagihan.id,
            tanggal,
            jumlah,
            metode,
            keterangan: teksOpsional(formData, "keterangan"),
            nomorKwitansi,
            dicatatOlehId: session.userId,
          },
        });
        await tx.kasTransaksi.create({
          data: {
            madrasahId,
            jenis: "MASUK",
            kategori: tagihan.jenisTagihan.nama,
            tanggal,
            jumlah,
            keterangan: `Pembayaran ${tagihan.jenisTagihan.nama} ${tagihan.periodeLabel} - ${tagihan.siswa.nama} (${nomorKwitansi})`,
            pembayaranId: pembayaran.id,
          },
        });
        await tx.tagihan.update({
          where: { id: tagihan.id },
          data: {
            status: tentukanStatus(
              tagihan.nominal,
              tagihan.diskon,
              totalTerbayar(tagihan.pembayaran) + jumlah,
            ),
          },
        });
      });
      break;
    } catch (e) {
      const tabrakan =
        e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
      if (!tabrakan || percobaan === 4) throw e;
    }
  }

  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "BAYAR",
    entitas: "Pembayaran",
    detail: { tagihanId: tagihan.id, jumlah, metode, nomorKwitansi },
  });
  // Beri tahu akun portal siswa & wali muridnya (bila sudah dibuat).
  await notifikasiUntukSiswa({
    madrasahId,
    siswaId: tagihan.siswaId,
    kecualiUserId: session.userId,
    notifikasi: {
      judul: "Pembayaran tercatat",
      isi: `Pembayaran ${tagihan.jenisTagihan.nama} ${tagihan.periodeLabel} untuk ${tagihan.siswa.nama} sebesar ${formatRupiah(jumlah)} tercatat (kwitansi ${nomorKwitansi}). Sisa tagihan ${formatRupiah(sisa - jumlah)}.`,
      tautan: "/portal",
    },
  });
  // Antrean WhatsApp pembayaran diterima bila add-on WA aktif
  // (best effort: kegagalan antrean tidak menggagalkan pembayaran).
  try {
    if (await whatsappAktif(prisma, madrasahId)) {
      const pembayaran = await prisma.pembayaran.findFirst({
        where: { madrasahId, nomorKwitansi },
        select: { id: true },
      });
      if (pembayaran) {
        await buatAntreanPembayaranDiterima(prisma, {
          madrasahId,
          pembayaranId: pembayaran.id,
          dibuatOlehId: session.userId,
        });
      }
    }
  } catch {
    // Abaikan: pembayaran sah sudah tercatat.
  }
  selesai(path, `Pembayaran tercatat. Nomor kwitansi ${nomorKwitansi}.`);
}

export async function batalkanPembayaran(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_KEUANGAN);
  const madrasahId = session.madrasahId;
  const pembayaranId = teks(formData, "pembayaranId");
  const alasan = teks(formData, "alasan");

  const pembayaran = await prisma.pembayaran.findFirst({
    where: { id: pembayaranId, madrasahId },
    include: {
      tagihan: {
        include: { pembayaran: { select: { jumlah: true, voidedAt: true } } },
      },
    },
  });
  if (!pembayaran) gagal("/keuangan/pembayaran", "Pembayaran tidak ditemukan.");
  const path = `/keuangan/tagihan/${pembayaran.tagihanId}`;
  if (pembayaran.voidedAt) gagal(path, "Pembayaran ini sudah dibatalkan.");
  if (!alasan) gagal(path, "Alasan pembatalan wajib diisi.");

  const terbayarBaru =
    totalTerbayar(pembayaran.tagihan.pembayaran) - pembayaran.jumlah;
  await prisma.$transaction(async (tx) => {
    await tx.pembayaran.update({
      where: { id: pembayaran.id },
      data: { voidedAt: new Date(), voidReason: alasan },
    });
    // Kas terkait dihapus agar saldo konsisten dengan pembayaran sah.
    await tx.kasTransaksi.deleteMany({
      where: { madrasahId, pembayaranId: pembayaran.id },
    });
    await tx.tagihan.update({
      where: { id: pembayaran.tagihanId },
      data: {
        status:
          pembayaran.tagihan.status === "BATAL"
            ? "BATAL"
            : tentukanStatus(
                pembayaran.tagihan.nominal,
                pembayaran.tagihan.diskon,
                terbayarBaru,
              ),
      },
    });
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "BATALKAN_PEMBAYARAN",
    entitas: "Pembayaran",
    entitasId: pembayaran.id,
    detail: { nomorKwitansi: pembayaran.nomorKwitansi, alasan },
  });
  selesai(path, `Pembayaran ${pembayaran.nomorKwitansi} dibatalkan.`);
}

export async function buatKasManual(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_KEUANGAN);
  const madrasahId = session.madrasahId;
  const path = "/keuangan/kas";
  const jenis = teks(formData, "jenis") as JenisKas;
  const kategori = teks(formData, "kategori");
  const tanggal = parseTanggal(teks(formData, "tanggal"));
  const jumlah = rupiahOpsional(formData, "jumlah");

  if (jenis !== "MASUK" && jenis !== "KELUAR") gagal(path, "Jenis kas tidak valid.");
  if (!kategori) gagal(path, "Kategori wajib diisi.");
  if (!tanggal) gagal(path, "Tanggal tidak valid.");
  if (jumlah === null || Number.isNaN(jumlah) || jumlah <= 0) {
    gagal(path, "Jumlah harus lebih dari 0.");
  }

  const dibuat = await prisma.kasTransaksi.create({
    data: {
      madrasahId,
      jenis,
      kategori,
      tanggal,
      jumlah,
      keterangan: teksOpsional(formData, "keterangan"),
    },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "BUAT",
    entitas: "KasTransaksi",
    entitasId: dibuat.id,
    detail: { jenis, kategori, jumlah },
  });
  selesai(path, "Transaksi kas tercatat.");
}

// ---------- Tahap akhir: edit & hapus jenis tagihan ----------

export async function ubahJenisTagihan(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_KEUANGAN);
  const path = "/keuangan/jenis";
  const nama = teks(formData, "nama");
  const nominalDefault = rupiahOpsional(formData, "nominalDefault");
  const periode = teks(formData, "periode") as PeriodeTagihan;
  if (!nama) gagal(path, "Nama jenis tagihan wajib diisi.");
  if (nominalDefault === null || Number.isNaN(nominalDefault) || nominalDefault < 0) {
    gagal(path, "Nominal default harus bilangan bulat rupiah, minimal 0.");
  }
  if (!PERIODE_LIST.includes(periode)) gagal(path, "Periode tidak valid.");
  const jenis = await prisma.jenisTagihan.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
  });
  if (!jenis) gagal(path, "Jenis tagihan tidak ditemukan.");
  try {
    await prisma.jenisTagihan.update({
      where: { id: jenis.id },
      data: {
        nama,
        deskripsi: teksOpsional(formData, "deskripsi"),
        nominalDefault,
        periode,
        isAktif: formData.get("isAktif") === "on",
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      gagal(path, `Jenis tagihan "${nama}" sudah ada.`);
    }
    throw e;
  }
  await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "UBAH", entitas: "JenisTagihan", entitasId: jenis.id, detail: { nama, nominalDefault, periode } });
  selesai(path, `Jenis tagihan ${nama} diperbarui. Tagihan yang sudah terbit tidak berubah.`);
}

export async function hapusJenisTagihan(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS_KEUANGAN);
  const path = "/keuangan/jenis";
  if (formData.get("konfirmasi") !== "on") {
    gagal(path, "Centang konfirmasi terlebih dahulu untuk menghapus data.");
  }
  const jenis = await prisma.jenisTagihan.findFirst({
    where: { id: teks(formData, "id"), madrasahId: session.madrasahId, deletedAt: null },
    include: { _count: { select: { tagihan: true } } },
  });
  if (!jenis) gagal(path, "Jenis tagihan tidak ditemukan.");
  if (jenis._count.tagihan > 0) {
    gagal(path, `Jenis tagihan "${jenis.nama}" sudah memiliki ${jenis._count.tagihan} tagihan sehingga tidak dapat dihapus. Nonaktifkan saja lewat Edit.`);
  }
  await prisma.jenisTagihan.update({
    where: { id: jenis.id },
    data: { deletedAt: new Date(), isAktif: false },
  });
  await catatAudit({ madrasahId: session.madrasahId, userId: session.userId, aksi: "HAPUS", entitas: "JenisTagihan", entitasId: jenis.id, detail: { nama: jenis.nama } });
  selesai(path, `Jenis tagihan ${jenis.nama} dihapus.`);
}
