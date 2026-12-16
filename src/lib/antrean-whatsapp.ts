import type {
  JenisNotifikasiWhatsApp,
  Prisma,
  StatusAntreanWhatsApp,
} from "@prisma/client";
import { formatTanggal } from "@/lib/kegiatan";
import { formatRupiah, sisaTagihan } from "@/lib/keuangan";
import {
  TEMPLATE_WA_BAWAAN,
  normalisasiNomorWhatsApp,
  renderTemplateWhatsApp,
  type PlaceholderWhatsApp,
} from "@/lib/whatsapp";

// Layanan antrean Notifikasi WhatsApp (database). Semua fungsi menerima
// madrasahId eksplisit dari sesi tervalidasi pemanggil dan hanya
// menyentuh data tenant tersebut. Pengiriman tetap manual lewat wa.me;
// layanan ini hanya membuat/menandai antrean.

export type DbWhatsApp = Prisma.TransactionClient;

export interface HasilBuatAntrean {
  dibuat: number;
  /** Dilewati karena antrean MENUNGGU yang sama sudah ada. */
  duplikat: number;
  /** Nama penerima yang dilewati karena nomor WA kosong/tidak valid. */
  tanpaNomor: string[];
}

const hasilKosong = (): HasilBuatAntrean => ({
  dibuat: 0,
  duplikat: 0,
  tanpaNomor: [],
});

export async function whatsappAktif(
  db: DbWhatsApp,
  madrasahId: string,
): Promise<boolean> {
  const row = await db.madrasahFitur.findUnique({
    where: { madrasahId_kode: { madrasahId, kode: "NOTIFIKASI_WHATSAPP" } },
    select: { isAktif: true },
  });
  return Boolean(row?.isAktif);
}

export async function templateEfektif(
  db: DbWhatsApp,
  madrasahId: string,
  jenis: JenisNotifikasiWhatsApp,
): Promise<string> {
  const row = await db.templatePesanWhatsApp.findUnique({
    where: { madrasahId_jenis: { madrasahId, jenis } },
    select: { isi: true },
  });
  return row?.isi ?? TEMPLATE_WA_BAWAAN[jenis];
}

interface PenerimaSiswa {
  namaPenerima: string;
  nomorWhatsApp: string;
  siswaId: string;
  namaSiswa: string;
  waliMuridId: string | null;
  rombelId: string | null;
  kelas: string;
}

/**
 * Penerima WA untuk seorang siswa: wali pertama bernomor valid
 * (noWhatsApp, cadangan telepon), bila tidak ada baru nomor siswa.
 */
export async function penerimaUntukSiswa(
  db: DbWhatsApp,
  madrasahId: string,
  siswaId: string,
): Promise<PenerimaSiswa | null> {
  const siswa = await db.siswa.findFirst({
    where: { id: siswaId, madrasahId, deletedAt: null },
    select: {
      id: true,
      nama: true,
      telepon: true,
      noWhatsApp: true,
      waliMurid: {
        where: { deletedAt: null },
        orderBy: { createdAt: "asc" },
        select: { id: true, nama: true, telepon: true, noWhatsApp: true },
      },
      penempatanSiswa: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          rombelId: true,
          rombel: {
            select: {
              nama: true,
              tingkat: { select: { nama: true } },
            },
          },
        },
      },
    },
  });
  if (!siswa) return null;
  const penempatan = siswa.penempatanSiswa[0];
  const kelas = penempatan
    ? `${penempatan.rombel.tingkat.nama} · ${penempatan.rombel.nama}`
    : "-";
  for (const wali of siswa.waliMurid) {
    const nomor =
      normalisasiNomorWhatsApp(wali.noWhatsApp) ??
      normalisasiNomorWhatsApp(wali.telepon);
    if (nomor) {
      return {
        namaPenerima: wali.nama,
        nomorWhatsApp: nomor,
        siswaId: siswa.id,
        namaSiswa: siswa.nama,
        waliMuridId: wali.id,
        rombelId: penempatan?.rombelId ?? null,
        kelas,
      };
    }
  }
  const nomorSiswa =
    normalisasiNomorWhatsApp(siswa.noWhatsApp) ??
    normalisasiNomorWhatsApp(siswa.telepon);
  if (!nomorSiswa) return null;
  return {
    namaPenerima: siswa.nama,
    nomorWhatsApp: nomorSiswa,
    siswaId: siswa.id,
    namaSiswa: siswa.nama,
    waliMuridId: null,
    rombelId: penempatan?.rombelId ?? null,
    kelas,
  };
}

interface InputAntrean {
  madrasahId: string;
  jenis: JenisNotifikasiWhatsApp;
  namaPenerima: string;
  nomorWhatsApp: string;
  isiPesan: string;
  siswaId?: string | null;
  waliMuridId?: string | null;
  pendaftarPPDBId?: string | null;
  rombelId?: string | null;
  tagihanId?: string | null;
  pembayaranId?: string | null;
  pengumumanId?: string | null;
  tanggalReferensi?: Date | null;
  dibuatOlehId?: string | null;
  /** Kunci dedupe antrean MENUNGGU (where tambahan). */
  dedupe?: Prisma.AntreanNotifikasiWhatsAppWhereInput;
}

async function buatSatuAntrean(
  db: DbWhatsApp,
  input: InputAntrean,
  hasil: HasilBuatAntrean,
): Promise<void> {
  if (input.dedupe) {
    const ada = await db.antreanNotifikasiWhatsApp.findFirst({
      where: {
        madrasahId: input.madrasahId,
        jenis: input.jenis,
        status: "MENUNGGU",
        nomorWhatsApp: input.nomorWhatsApp,
        ...input.dedupe,
      },
      select: { id: true },
    });
    if (ada) {
      hasil.duplikat += 1;
      return;
    }
  }
  await db.antreanNotifikasiWhatsApp.create({
    data: {
      madrasahId: input.madrasahId,
      jenis: input.jenis,
      namaPenerima: input.namaPenerima,
      nomorWhatsApp: input.nomorWhatsApp,
      isiPesan: input.isiPesan,
      siswaId: input.siswaId ?? null,
      waliMuridId: input.waliMuridId ?? null,
      pendaftarPPDBId: input.pendaftarPPDBId ?? null,
      rombelId: input.rombelId ?? null,
      tagihanId: input.tagihanId ?? null,
      pembayaranId: input.pembayaranId ?? null,
      pengumumanId: input.pengumumanId ?? null,
      tanggalReferensi: input.tanggalReferensi ?? null,
      dibuatOlehId: input.dibuatOlehId ?? null,
    },
  });
  hasil.dibuat += 1;
}

async function namaMadrasah(db: DbWhatsApp, madrasahId: string): Promise<string> {
  const m = await db.madrasah.findFirst({
    where: { id: madrasahId },
    select: { nama: true },
  });
  return m?.nama ?? "Madrasah";
}

function nilaiDasar(
  penerima: PenerimaSiswa,
  namaMadrasahTenant: string,
): Partial<Record<PlaceholderWhatsApp, string>> {
  return {
    nama: penerima.namaPenerima,
    namaSiswa: penerima.namaSiswa,
    namaMadrasah: namaMadrasahTenant,
    kelas: penerima.kelas,
  };
}

/** Pengingat SPP untuk satu tagihan belum lunas. */
export async function buatAntreanSppTagihan(
  db: DbWhatsApp,
  params: { madrasahId: string; tagihanId: string; dibuatOlehId?: string | null },
): Promise<HasilBuatAntrean> {
  const hasil = hasilKosong();
  const tagihan = await db.tagihan.findFirst({
    where: {
      id: params.tagihanId,
      madrasahId: params.madrasahId,
      status: { in: ["BELUM_LUNAS", "SEBAGIAN"] },
    },
    include: {
      jenisTagihan: { select: { nama: true } },
      siswa: { select: { id: true, nama: true } },
      pembayaran: { select: { jumlah: true, voidedAt: true } },
    },
  });
  if (!tagihan) return hasil;
  const penerima = await penerimaUntukSiswa(db, params.madrasahId, tagihan.siswaId);
  if (!penerima) {
    hasil.tanpaNomor.push(tagihan.siswa.nama);
    return hasil;
  }
  const [template, namaTenant] = await Promise.all([
    templateEfektif(db, params.madrasahId, "TAGIHAN_SPP"),
    namaMadrasah(db, params.madrasahId),
  ]);
  await buatSatuAntrean(
    db,
    {
      madrasahId: params.madrasahId,
      jenis: "TAGIHAN_SPP",
      namaPenerima: penerima.namaPenerima,
      nomorWhatsApp: penerima.nomorWhatsApp,
      isiPesan: renderTemplateWhatsApp(template, {
        ...nilaiDasar(penerima, namaTenant),
        tagihan: tagihan.jenisTagihan.nama,
        periode: tagihan.periodeLabel,
        nominal: formatRupiah(tagihan.nominal - tagihan.diskon),
        sisa: formatRupiah(sisaTagihan(tagihan)),
        jatuhTempo: tagihan.jatuhTempo
          ? formatTanggal(tagihan.jatuhTempo)
          : "-",
      }),
      siswaId: penerima.siswaId,
      waliMuridId: penerima.waliMuridId,
      rombelId: penerima.rombelId,
      tagihanId: tagihan.id,
      dibuatOlehId: params.dibuatOlehId ?? null,
      dedupe: { tagihanId: tagihan.id },
    },
    hasil,
  );
  return hasil;
}

/** Pengingat SPP massal untuk semua tagihan belum lunas satu rombel/kelas. */
export async function buatAntreanSppPerKelas(
  db: DbWhatsApp,
  params: {
    madrasahId: string;
    rombelId: string;
    periodeLabel?: string | null;
    dibuatOlehId?: string | null;
  },
): Promise<HasilBuatAntrean> {
  const hasil = hasilKosong();
  const rombel = await db.rombel.findFirst({
    where: { id: params.rombelId, madrasahId: params.madrasahId, deletedAt: null },
    select: { id: true, tahunAjaranId: true },
  });
  if (!rombel) return hasil;
  const penempatan = await db.penempatanSiswa.findMany({
    where: {
      madrasahId: params.madrasahId,
      rombelId: rombel.id,
      tahunAjaranId: rombel.tahunAjaranId,
      siswa: { status: "AKTIF", deletedAt: null },
    },
    select: { siswaId: true },
  });
  const tagihanList = await db.tagihan.findMany({
    where: {
      madrasahId: params.madrasahId,
      siswaId: { in: penempatan.map((p) => p.siswaId) },
      status: { in: ["BELUM_LUNAS", "SEBAGIAN"] },
      ...(params.periodeLabel ? { periodeLabel: params.periodeLabel } : {}),
    },
    select: { id: true },
    orderBy: [{ jatuhTempo: "asc" }, { createdAt: "asc" }],
  });
  for (const t of tagihanList) {
    const satu = await buatAntreanSppTagihan(db, {
      madrasahId: params.madrasahId,
      tagihanId: t.id,
      dibuatOlehId: params.dibuatOlehId,
    });
    hasil.dibuat += satu.dibuat;
    hasil.duplikat += satu.duplikat;
    hasil.tanpaNomor.push(...satu.tanpaNomor);
  }
  return hasil;
}

/** Antrean pembayaran diterima untuk satu Pembayaran sah. */
export async function buatAntreanPembayaranDiterima(
  db: DbWhatsApp,
  params: { madrasahId: string; pembayaranId: string; dibuatOlehId?: string | null },
): Promise<HasilBuatAntrean> {
  const hasil = hasilKosong();
  const pembayaran = await db.pembayaran.findFirst({
    where: { id: params.pembayaranId, madrasahId: params.madrasahId, voidedAt: null },
    include: {
      tagihan: {
        include: {
          jenisTagihan: { select: { nama: true } },
          siswa: { select: { id: true, nama: true } },
          pembayaran: { select: { jumlah: true, voidedAt: true } },
        },
      },
    },
  });
  if (!pembayaran) return hasil;
  const penerima = await penerimaUntukSiswa(
    db,
    params.madrasahId,
    pembayaran.tagihan.siswaId,
  );
  if (!penerima) {
    hasil.tanpaNomor.push(pembayaran.tagihan.siswa.nama);
    return hasil;
  }
  const [template, namaTenant] = await Promise.all([
    templateEfektif(db, params.madrasahId, "PEMBAYARAN_DITERIMA"),
    namaMadrasah(db, params.madrasahId),
  ]);
  await buatSatuAntrean(
    db,
    {
      madrasahId: params.madrasahId,
      jenis: "PEMBAYARAN_DITERIMA",
      namaPenerima: penerima.namaPenerima,
      nomorWhatsApp: penerima.nomorWhatsApp,
      isiPesan: renderTemplateWhatsApp(template, {
        ...nilaiDasar(penerima, namaTenant),
        tagihan: pembayaran.tagihan.jenisTagihan.nama,
        periode: pembayaran.tagihan.periodeLabel,
        jumlah: formatRupiah(pembayaran.jumlah),
        kwitansi: pembayaran.nomorKwitansi,
        sisa: formatRupiah(sisaTagihan(pembayaran.tagihan)),
      }),
      siswaId: penerima.siswaId,
      waliMuridId: penerima.waliMuridId,
      rombelId: penerima.rombelId,
      tagihanId: pembayaran.tagihanId,
      pembayaranId: pembayaran.id,
      dibuatOlehId: params.dibuatOlehId ?? null,
      dedupe: { pembayaranId: pembayaran.id },
    },
    hasil,
  );
  return hasil;
}

/**
 * Antrean pengumuman ke wali (target SEMUA/WALI) atau siswa (target
 * SISWA), opsional dibatasi satu rombel. Target GURU tidak dibuatkan
 * antrean (penerima antrean adalah siswa/wali/pendaftar).
 */
export async function buatAntreanPengumuman(
  db: DbWhatsApp,
  params: {
    madrasahId: string;
    pengumumanId: string;
    rombelId?: string | null;
    dibuatOlehId?: string | null;
  },
): Promise<HasilBuatAntrean> {
  const hasil = hasilKosong();
  const pengumuman = await db.pengumuman.findFirst({
    where: { id: params.pengumumanId, madrasahId: params.madrasahId, isAktif: true },
  });
  if (!pengumuman || pengumuman.target === "GURU") return hasil;

  let siswaIds: string[];
  if (params.rombelId) {
    const rombel = await db.rombel.findFirst({
      where: { id: params.rombelId, madrasahId: params.madrasahId, deletedAt: null },
      select: { id: true, tahunAjaranId: true },
    });
    if (!rombel) return hasil;
    const penempatan = await db.penempatanSiswa.findMany({
      where: {
        madrasahId: params.madrasahId,
        rombelId: rombel.id,
        tahunAjaranId: rombel.tahunAjaranId,
        siswa: { status: "AKTIF", deletedAt: null },
      },
      select: { siswaId: true },
    });
    siswaIds = penempatan.map((p) => p.siswaId);
  } else {
    const siswaList = await db.siswa.findMany({
      where: { madrasahId: params.madrasahId, status: "AKTIF", deletedAt: null },
      select: { id: true },
      orderBy: { nama: "asc" },
    });
    siswaIds = siswaList.map((s) => s.id);
  }

  const [template, namaTenant] = await Promise.all([
    templateEfektif(db, params.madrasahId, "PENGUMUMAN"),
    namaMadrasah(db, params.madrasahId),
  ]);
  const nomorTerpakai = new Set<string>();
  for (const siswaId of siswaIds) {
    const penerima = await penerimaUntukSiswa(db, params.madrasahId, siswaId);
    if (!penerima) {
      const siswa = await db.siswa.findFirst({
        where: { id: siswaId, madrasahId: params.madrasahId },
        select: { nama: true },
      });
      if (siswa) hasil.tanpaNomor.push(siswa.nama);
      continue;
    }
    // Satu wali dengan beberapa anak hanya menerima satu pesan.
    if (nomorTerpakai.has(penerima.nomorWhatsApp)) {
      hasil.duplikat += 1;
      continue;
    }
    nomorTerpakai.add(penerima.nomorWhatsApp);
    await buatSatuAntrean(
      db,
      {
        madrasahId: params.madrasahId,
        jenis: "PENGUMUMAN",
        namaPenerima: penerima.namaPenerima,
        nomorWhatsApp: penerima.nomorWhatsApp,
        isiPesan: renderTemplateWhatsApp(template, {
          ...nilaiDasar(penerima, namaTenant),
          judulPengumuman: pengumuman.judul,
          isiPengumuman: pengumuman.isi,
        }),
        siswaId: penerima.siswaId,
        waliMuridId: penerima.waliMuridId,
        rombelId: penerima.rombelId,
        pengumumanId: pengumuman.id,
        dibuatOlehId: params.dibuatOlehId ?? null,
        dedupe: { pengumumanId: pengumuman.id },
      },
      hasil,
    );
  }
  return hasil;
}

/** Antrean PPDB diterima untuk satu pendaftar berstatus diterima. */
export async function buatAntreanPpdbDiterima(
  db: DbWhatsApp,
  params: { madrasahId: string; pendaftarId: string; dibuatOlehId?: string | null },
): Promise<HasilBuatAntrean> {
  const hasil = hasilKosong();
  const pendaftar = await db.pendaftarPPDB.findFirst({
    where: {
      id: params.pendaftarId,
      madrasahId: params.madrasahId,
      status: { in: ["DITERIMA", "DAFTAR_ULANG"] },
    },
  });
  if (!pendaftar) return hasil;
  const nomor =
    normalisasiNomorWhatsApp(pendaftar.noWhatsAppWali) ??
    normalisasiNomorWhatsApp(pendaftar.teleponWali);
  if (!nomor) {
    hasil.tanpaNomor.push(pendaftar.nama);
    return hasil;
  }
  const [template, namaTenant] = await Promise.all([
    templateEfektif(db, params.madrasahId, "PPDB_DITERIMA"),
    namaMadrasah(db, params.madrasahId),
  ]);
  await buatSatuAntrean(
    db,
    {
      madrasahId: params.madrasahId,
      jenis: "PPDB_DITERIMA",
      namaPenerima: pendaftar.namaWali,
      nomorWhatsApp: nomor,
      isiPesan: renderTemplateWhatsApp(template, {
        nama: pendaftar.namaWali,
        namaSiswa: pendaftar.nama,
        namaMadrasah: namaTenant,
        nomorPendaftaran: pendaftar.nomorPendaftaran,
      }),
      siswaId: pendaftar.siswaId,
      pendaftarPPDBId: pendaftar.id,
      dibuatOlehId: params.dibuatOlehId ?? null,
      dedupe: { pendaftarPPDBId: pendaftar.id },
    },
    hasil,
  );
  return hasil;
}

/** Antrean absensi alpa pada tanggal tertentu (opsional satu rombel). */
export async function buatAntreanAbsensiAlpa(
  db: DbWhatsApp,
  params: {
    madrasahId: string;
    tanggal: Date;
    rombelId?: string | null;
    dibuatOlehId?: string | null;
  },
): Promise<HasilBuatAntrean> {
  const hasil = hasilKosong();
  let siswaFilter: string[] | undefined;
  if (params.rombelId) {
    const rombel = await db.rombel.findFirst({
      where: { id: params.rombelId, madrasahId: params.madrasahId, deletedAt: null },
      select: { id: true, tahunAjaranId: true },
    });
    if (!rombel) return hasil;
    const penempatan = await db.penempatanSiswa.findMany({
      where: {
        madrasahId: params.madrasahId,
        rombelId: rombel.id,
        tahunAjaranId: rombel.tahunAjaranId,
      },
      select: { siswaId: true },
    });
    siswaFilter = penempatan.map((p) => p.siswaId);
  }
  const alpaList = await db.absensiSiswa.findMany({
    where: {
      madrasahId: params.madrasahId,
      tanggal: params.tanggal,
      status: "ALPA",
      ...(siswaFilter ? { siswaId: { in: siswaFilter } } : {}),
    },
    include: { siswa: { select: { id: true, nama: true } } },
    orderBy: { siswa: { nama: "asc" } },
  });
  const [template, namaTenant] = await Promise.all([
    templateEfektif(db, params.madrasahId, "ABSENSI_ALPA"),
    namaMadrasah(db, params.madrasahId),
  ]);
  for (const alpa of alpaList) {
    const penerima = await penerimaUntukSiswa(db, params.madrasahId, alpa.siswaId);
    if (!penerima) {
      hasil.tanpaNomor.push(alpa.siswa.nama);
      continue;
    }
    await buatSatuAntrean(
      db,
      {
        madrasahId: params.madrasahId,
        jenis: "ABSENSI_ALPA",
        namaPenerima: penerima.namaPenerima,
        nomorWhatsApp: penerima.nomorWhatsApp,
        isiPesan: renderTemplateWhatsApp(template, {
          ...nilaiDasar(penerima, namaTenant),
          tanggal: formatTanggal(params.tanggal),
        }),
        siswaId: penerima.siswaId,
        waliMuridId: penerima.waliMuridId,
        rombelId: penerima.rombelId,
        tanggalReferensi: params.tanggal,
        dibuatOlehId: params.dibuatOlehId ?? null,
        dedupe: { siswaId: alpa.siswaId, tanggalReferensi: params.tanggal },
      },
      hasil,
    );
  }
  return hasil;
}

/**
 * Tandai antrean terkirim/gagal secara manual oleh petugas.
 * Hanya antrean tenant sendiri; gagal wajib beralasan/catatan.
 * Mengembalikan false bila antrean tidak ditemukan di tenant ini.
 */
export async function tandaiAntreanWhatsApp(
  db: DbWhatsApp,
  params: {
    madrasahId: string;
    antreanId: string;
    status: Extract<StatusAntreanWhatsApp, "TERKIRIM" | "GAGAL">;
    ditandaiOlehId: string;
    catatanGagal?: string | null;
  },
): Promise<boolean> {
  const hasil = await db.antreanNotifikasiWhatsApp.updateMany({
    where: { id: params.antreanId, madrasahId: params.madrasahId },
    data: {
      status: params.status,
      ditandaiOlehId: params.ditandaiOlehId,
      ditandaiAt: new Date(),
      catatanGagal:
        params.status === "GAGAL" ? (params.catatanGagal ?? null) : null,
    },
  });
  return hasil.count > 0;
}
