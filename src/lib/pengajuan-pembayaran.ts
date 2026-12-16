import { randomBytes } from "node:crypto";
import type { MetodePengajuanPembayaran, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { catatAudit } from "@/lib/audit";
import { parseTanggal, tanggalHariIni } from "@/lib/kegiatan";
import {
  formatRupiah,
  sisaTagihan,
  tentukanStatus,
  totalTerbayar,
} from "@/lib/keuangan";
import { notifikasiUntukRole } from "@/lib/notifikasi";
import {
  METODE_PENGAJUAN_LABEL,
  ROLE_TINJAU_PEMBAYARAN,
  buatKodeDemo,
  metodeDemo,
  metodePembayaranSah,
  validasiNominalPengajuan,
} from "@/lib/pembayaran-demo";
import { penyimpananBerkas } from "@/lib/storage-berkas";
import {
  buatAntreanPembayaranDiterima,
  whatsappAktif,
} from "@/lib/antrean-whatsapp";

// Layanan Payment SPP DEMO/manual. Bukan payment gateway: tidak ada
// API dan tidak ada uang sungguhan yang berpindah lewat aplikasi.
// Wali/siswa mengajukan, Bendahara/Admin/Kepala meninjau; persetujuan
// atomik membuat Pembayaran sah + kwitansi + kas + status tagihan +
// audit + notifikasi dalam aplikasi + antrean WhatsApp (bila aktif).

export class GalatPengajuan extends Error {}

async function entitlementAktif(madrasahId: string, kode: string) {
  const row = await prisma.madrasahFitur.findUnique({
    where: { madrasahId_kode: { madrasahId, kode } },
    select: { isAktif: true },
  });
  return Boolean(row?.isAktif);
}

async function wajibPaymentAktif(madrasahId: string) {
  if (!(await entitlementAktif(madrasahId, "PAYMENT_GATEWAY_SPP"))) {
    throw new GalatPengajuan(
      "Fitur tambahan Payment Gateway SPP (demo/manual) belum aktif untuk madrasah ini. Hubungi operator platform untuk mengaktifkannya.",
    );
  }
}

/** Siswa yang tertaut ke akun portal pengaju (tidak pernah dari input). */
export async function siswaMilikPengaju(params: {
  madrasahId: string;
  userId: string;
  role: Role;
}): Promise<string[]> {
  const membership = await prisma.membership.findFirst({
    where: {
      madrasahId: params.madrasahId,
      userId: params.userId,
      role: params.role,
      isAktif: true,
    },
    select: { siswaId: true, waliMuridId: true },
  });
  if (params.role === "SISWA") {
    const siswa = await prisma.siswa.findFirst({
      where: {
        madrasahId: params.madrasahId,
        deletedAt: null,
        OR: [
          ...(membership?.siswaId ? [{ id: membership.siswaId }] : []),
          { userId: params.userId },
        ],
      },
      select: { id: true },
    });
    return siswa ? [siswa.id] : [];
  }
  if (params.role === "WALI_MURID") {
    const waliList = await prisma.waliMurid.findMany({
      where: {
        madrasahId: params.madrasahId,
        deletedAt: null,
        OR: [
          ...(membership?.waliMuridId
            ? [{ id: membership.waliMuridId }]
            : []),
          { userId: params.userId },
        ],
      },
      select: { siswaId: true },
    });
    return [...new Set(waliList.map((w) => w.siswaId))];
  }
  return [];
}

export async function ajukanPembayaran(params: {
  madrasahId: string;
  pengajuUserId: string;
  role: Role;
  tagihanId: string;
  nominal: number;
  metode: MetodePengajuanPembayaran;
  catatan?: string | null;
  fileBukti?: File | null;
}) {
  await wajibPaymentAktif(params.madrasahId);
  if (params.role !== "SISWA" && params.role !== "WALI_MURID") {
    throw new GalatPengajuan(
      "Pengajuan pembayaran hanya dari portal siswa/wali murid.",
    );
  }
  const siswaIds = await siswaMilikPengaju({
    madrasahId: params.madrasahId,
    userId: params.pengajuUserId,
    role: params.role,
  });
  const tagihan = await prisma.tagihan.findFirst({
    where: {
      id: params.tagihanId,
      madrasahId: params.madrasahId,
      siswaId: { in: siswaIds },
    },
    include: {
      siswa: { select: { nama: true } },
      jenisTagihan: { select: { nama: true } },
      pembayaran: { select: { jumlah: true, voidedAt: true } },
    },
  });
  if (!tagihan) {
    throw new GalatPengajuan(
      "Tagihan tidak ditemukan untuk akun Anda. Pilih tagihan dari daftar portal.",
    );
  }
  if (tagihan.status === "BATAL") {
    throw new GalatPengajuan("Tagihan ini sudah dibatalkan.");
  }
  const sisa = sisaTagihan(tagihan);
  const validasi = validasiNominalPengajuan(params.nominal, sisa);
  if (!validasi.ok) throw new GalatPengajuan(validasi.pesan);

  const catatan = params.catatan?.trim() || null;
  const file = params.fileBukti;
  const adaFile = Boolean(file && file.size > 0);
  if (!adaFile && !catatan) {
    throw new GalatPengajuan(
      "Tanpa bukti bayar, catatan wajib diisi (mis. tanggal dan cara pembayaran di luar aplikasi).",
    );
  }

  let buktiBerkasId: string | null = null;
  if (adaFile && file) {
    if (!(await entitlementAktif(params.madrasahId, "UPLOAD_BERKAS"))) {
      throw new GalatPengajuan(
        "Upload Berkas belum aktif untuk madrasah ini, sehingga bukti tidak dapat dilampirkan. Ajukan tanpa bukti dan isi catatan pembayaran.",
      );
    }
    const hasil = await penyimpananBerkas.simpan({
      madrasahId: params.madrasahId,
      diunggahOlehId: params.pengajuUserId,
      kategori: "BUKTI_BAYAR",
      file,
      keterangan: `Bukti pengajuan ${tagihan.jenisTagihan.nama} ${tagihan.periodeLabel} - ${tagihan.siswa.nama}`,
      relasi: { siswaId: tagihan.siswaId },
    });
    if (!hasil.ok) throw new GalatPengajuan(hasil.pesan);
    buktiBerkasId = hasil.berkas.id;
  }

  const kodeDemo = buatKodeDemo(
    params.metode,
    randomBytes(8).toString("hex"),
  );
  let pengajuan;
  try {
    pengajuan = await prisma.pengajuanPembayaran.create({
      data: {
        madrasahId: params.madrasahId,
        tagihanId: tagihan.id,
        siswaId: tagihan.siswaId,
        pengajuUserId: params.pengajuUserId,
        nominal: params.nominal,
        metode: params.metode,
        kodeDemo,
        catatanPengaju: catatan,
        buktiBerkasId,
      },
    });
  } catch (e) {
    // Jangan tinggalkan berkas bukti yatim bila pengajuan gagal dibuat.
    if (buktiBerkasId) {
      await prisma.$transaction(async (tx) => {
        await tx.berkasIsi.deleteMany({ where: { berkasId: buktiBerkasId } });
        await tx.berkas.updateMany({
          where: { id: buktiBerkasId, madrasahId: params.madrasahId },
          data: { deletedAt: new Date(), visibilitas: "PRIVAT" },
        });
      }).catch(() => undefined);
    }
    throw e;
  }

  await catatAudit({
    madrasahId: params.madrasahId,
    userId: params.pengajuUserId,
    aksi: "AJUKAN_PEMBAYARAN",
    entitas: "PengajuanPembayaran",
    entitasId: pengajuan.id,
    detail: {
      tagihanId: tagihan.id,
      siswaId: tagihan.siswaId,
      nominal: params.nominal,
      metode: params.metode,
      adaBukti: Boolean(buktiBerkasId),
    },
  });
  await notifikasiUntukRole({
    madrasahId: params.madrasahId,
    roles: ROLE_TINJAU_PEMBAYARAN,
    kecualiUserId: params.pengajuUserId,
    notifikasi: {
      judul: "Pengajuan pembayaran SPP menunggu persetujuan",
      isi: `${tagihan.siswa.nama} mengajukan pembayaran ${tagihan.jenisTagihan.nama} ${tagihan.periodeLabel} sebesar ${formatRupiah(params.nominal)} (${METODE_PENGAJUAN_LABEL[params.metode]}). Tinjau di menu Pembayaran SPP Demo per kelas.`,
      tautan: "/keuangan/pembayaran-demo",
    },
  });
  return pengajuan;
}

async function penerimaNotifikasiSiswa(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  madrasahId: string,
  siswaId: string,
  pengajuUserId: string,
): Promise<string[]> {
  const [siswa, waliList, memberships] = await Promise.all([
    tx.siswa.findFirst({
      where: { id: siswaId, madrasahId },
      select: { userId: true },
    }),
    tx.waliMurid.findMany({
      where: { madrasahId, siswaId },
      select: { userId: true },
    }),
    tx.membership.findMany({
      where: {
        madrasahId,
        isAktif: true,
        OR: [{ siswaId }, { waliMurid: { siswaId } }],
      },
      select: { userId: true },
    }),
  ]);
  return [
    ...new Set([
      pengajuUserId,
      ...(siswa?.userId ? [siswa.userId] : []),
      ...waliList.flatMap((w) => (w.userId ? [w.userId] : [])),
      ...memberships.map((m) => m.userId),
    ]),
  ];
}

/**
 * Setujui pengajuan secara atomik. Dobel setujui dicegah klaim
 * updateMany berstatus MENUNGGU di dalam transaksi yang sama dengan
 * pembuatan pembayaran/kwitansi/kas; nominal melebihi sisa saat
 * ditinjau membatalkan seluruh transaksi.
 */
export async function setujuiPengajuan(params: {
  madrasahId: string;
  pengajuanId: string;
  peninjauId: string;
}) {
  await wajibPaymentAktif(params.madrasahId);
  const tanggal = parseTanggal(tanggalHariIni())!;
  return prisma.$transaction(async (tx) => {
    // Serialisasi penomoran kwitansi per tenant.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${params.madrasahId + ":kwitansi"}))`;

    const klaim = await tx.pengajuanPembayaran.updateMany({
      where: {
        id: params.pengajuanId,
        madrasahId: params.madrasahId,
        status: "MENUNGGU",
      },
      data: {
        status: "DISETUJUI",
        peninjauId: params.peninjauId,
        ditinjauAt: new Date(),
        alasanTolak: null,
      },
    });
    if (klaim.count === 0) {
      throw new GalatPengajuan(
        "Pengajuan tidak ditemukan atau sudah ditinjau sebelumnya. Persetujuan ganda ditolak.",
      );
    }
    const pengajuan = await tx.pengajuanPembayaran.findFirst({
      where: { id: params.pengajuanId, madrasahId: params.madrasahId },
      include: {
        tagihan: {
          include: {
            jenisTagihan: { select: { nama: true } },
            siswa: { select: { nama: true } },
            pembayaran: { select: { jumlah: true, voidedAt: true } },
          },
        },
      },
    });
    if (!pengajuan) throw new GalatPengajuan("Pengajuan tidak ditemukan.");
    const tagihan = pengajuan.tagihan;
    if (tagihan.status === "BATAL") {
      throw new GalatPengajuan("Tagihan ini sudah dibatalkan.");
    }
    const sisa = sisaTagihan(tagihan);
    const validasi = validasiNominalPengajuan(pengajuan.nominal, sisa);
    if (!validasi.ok) throw new GalatPengajuan(validasi.pesan);

    const awalan = `KWT-${tanggal.getUTCFullYear()}-`;
    const terakhir = await tx.pembayaran.findFirst({
      where: { madrasahId: params.madrasahId, nomorKwitansi: { startsWith: awalan } },
      orderBy: { nomorKwitansi: "desc" },
      select: { nomorKwitansi: true },
    });
    const urut = terakhir
      ? Number(terakhir.nomorKwitansi.slice(awalan.length)) + 1
      : 1;
    const nomorKwitansi = `${awalan}${String(urut).padStart(4, "0")}`;

    const keterangan = `Pengajuan pembayaran ${METODE_PENGAJUAN_LABEL[pengajuan.metode]}${metodeDemo(pengajuan.metode) ? " (DEMO, bukan pembayaran nyata)" : ""}${pengajuan.kodeDemo ? ` kode ${pengajuan.kodeDemo}` : ""} disetujui bendahara/admin/kepala.`;
    const pembayaran = await tx.pembayaran.create({
      data: {
        madrasahId: params.madrasahId,
        tagihanId: tagihan.id,
        tanggal,
        jumlah: pengajuan.nominal,
        metode: metodePembayaranSah(pengajuan.metode),
        keterangan,
        nomorKwitansi,
        dicatatOlehId: params.peninjauId,
      },
    });
    await tx.kasTransaksi.create({
      data: {
        madrasahId: params.madrasahId,
        jenis: "MASUK",
        kategori: tagihan.jenisTagihan.nama,
        tanggal,
        jumlah: pengajuan.nominal,
        keterangan: `Pembayaran ${tagihan.jenisTagihan.nama} ${tagihan.periodeLabel} - ${tagihan.siswa.nama} (${nomorKwitansi})`,
        pembayaranId: pembayaran.id,
      },
    });
    const terbayarBaru = totalTerbayar(tagihan.pembayaran) + pengajuan.nominal;
    await tx.tagihan.update({
      where: { id: tagihan.id },
      data: {
        status: tentukanStatus(tagihan.nominal, tagihan.diskon, terbayarBaru),
      },
    });
    await tx.pengajuanPembayaran.update({
      where: { id: pengajuan.id },
      data: { pembayaranId: pembayaran.id },
    });
    await tx.auditLog.create({
      data: {
        madrasahId: params.madrasahId,
        userId: params.peninjauId,
        aksi: "SETUJUI_PENGAJUAN_PEMBAYARAN",
        entitas: "PengajuanPembayaran",
        entitasId: pengajuan.id,
        detail: {
          tagihanId: tagihan.id,
          siswaId: pengajuan.siswaId,
          nominal: pengajuan.nominal,
          metode: pengajuan.metode,
          nomorKwitansi,
          pembayaranId: pembayaran.id,
        },
      },
    });

    const penerima = await penerimaNotifikasiSiswa(
      tx,
      params.madrasahId,
      pengajuan.siswaId,
      pengajuan.pengajuUserId,
    );
    if (penerima.length > 0) {
      await tx.notifikasi.createMany({
        data: penerima.map((userId) => ({
          madrasahId: params.madrasahId,
          userId,
          judul: "Pengajuan pembayaran disetujui",
          isi: `Pembayaran ${tagihan.jenisTagihan.nama} ${tagihan.periodeLabel} untuk ${tagihan.siswa.nama} sebesar ${formatRupiah(pengajuan.nominal)} disetujui (kwitansi ${nomorKwitansi}). Sisa tagihan ${formatRupiah(sisa - pengajuan.nominal)}.`,
          tautan: "/portal",
        })),
      });
    }
    let antreanWhatsApp = 0;
    if (await whatsappAktif(tx, params.madrasahId)) {
      const hasil = await buatAntreanPembayaranDiterima(tx, {
        madrasahId: params.madrasahId,
        pembayaranId: pembayaran.id,
        dibuatOlehId: params.peninjauId,
      });
      antreanWhatsApp = hasil.dibuat;
    }
    return { pengajuanId: pengajuan.id, pembayaranId: pembayaran.id, nomorKwitansi, antreanWhatsApp };
  });
}

/** Tolak pengajuan dengan alasan wajib; wali dapat mengajukan ulang. */
export async function tolakPengajuan(params: {
  madrasahId: string;
  pengajuanId: string;
  peninjauId: string;
  alasan: string;
}) {
  await wajibPaymentAktif(params.madrasahId);
  const alasan = params.alasan.trim();
  if (!alasan) {
    throw new GalatPengajuan("Alasan penolakan wajib diisi.");
  }
  return prisma.$transaction(async (tx) => {
    const klaim = await tx.pengajuanPembayaran.updateMany({
      where: {
        id: params.pengajuanId,
        madrasahId: params.madrasahId,
        status: "MENUNGGU",
      },
      data: {
        status: "DITOLAK",
        peninjauId: params.peninjauId,
        ditinjauAt: new Date(),
        alasanTolak: alasan.slice(0, 500),
      },
    });
    if (klaim.count === 0) {
      throw new GalatPengajuan(
        "Pengajuan tidak ditemukan atau sudah ditinjau sebelumnya.",
      );
    }
    const pengajuan = await tx.pengajuanPembayaran.findFirst({
      where: { id: params.pengajuanId, madrasahId: params.madrasahId },
      include: {
        tagihan: {
          include: {
            jenisTagihan: { select: { nama: true } },
            siswa: { select: { nama: true } },
          },
        },
      },
    });
    if (!pengajuan) throw new GalatPengajuan("Pengajuan tidak ditemukan.");
    await tx.auditLog.create({
      data: {
        madrasahId: params.madrasahId,
        userId: params.peninjauId,
        aksi: "TOLAK_PENGAJUAN_PEMBAYARAN",
        entitas: "PengajuanPembayaran",
        entitasId: pengajuan.id,
        detail: {
          tagihanId: pengajuan.tagihanId,
          siswaId: pengajuan.siswaId,
          nominal: pengajuan.nominal,
          alasan: alasan.slice(0, 500),
        },
      },
    });
    const penerima = await penerimaNotifikasiSiswa(
      tx,
      params.madrasahId,
      pengajuan.siswaId,
      pengajuan.pengajuUserId,
    );
    if (penerima.length > 0) {
      await tx.notifikasi.createMany({
        data: penerima.map((userId) => ({
          madrasahId: params.madrasahId,
          userId,
          judul: "Pengajuan pembayaran ditolak",
          isi: `Pengajuan pembayaran ${pengajuan.tagihan.jenisTagihan.nama} ${pengajuan.tagihan.periodeLabel} untuk ${pengajuan.tagihan.siswa.nama} sebesar ${formatRupiah(pengajuan.nominal)} ditolak. Alasan: ${alasan.slice(0, 500)}. Silakan ajukan ulang dari portal.`,
          tautan: "/portal",
        })),
      });
    }
    return { pengajuanId: pengajuan.id };
  });
}
