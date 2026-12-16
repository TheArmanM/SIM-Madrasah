import { createHash } from "node:crypto";
import type {
  Berkas,
  KategoriBerkas,
  Role,
  VisibilitasBerkas,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { catatAudit } from "@/lib/audit";
import { tenantPunyaFitur } from "@/lib/fitur";
import {
  JUMLAH_MAKS_BERKAS_TENANT,
  KUOTA_BERKAS_TENANT,
  bolehAksesBerkas,
  formatUkuran,
  namaBerkasAman,
  validasiBerkas,
  visibilitasAman,
} from "@/lib/berkas";

// Adapter penyimpanan berkas.
//
// Mode saat ini: "database" terbatas untuk demo/produksi awal tanpa
// kredensial baru — metadata di Berkas, isi biner terpisah di
// BerkasIsi, batas 2 MiB/berkas dan kuota per tenant (berkas.ts).
// Filesystem lokal tidak dipakai karena hosting serverless (Vercel)
// tidak menyediakan disk persisten.
//
// Jalur object storage (tahap berikutnya bila volume tumbuh):
// implementasikan interface PenyimpananBerkas yang sama dengan
// S3/R2/Vercel Blob — simpan() menulis objek ke bucket privat dengan
// kunci `<madrasahId>/<berkasId>`, ambil() membaca objek (atau signed
// URL berumur pendek), hapus() menghapus objek; lalu migrasikan isi
// BerkasIsi ke bucket dan kosongkan tabelnya. Metadata, kuota, dan
// aturan akses tidak berubah.

export interface RelasiBerkas {
  pendaftarPPDBId?: string | null;
  siswaId?: string | null;
  guruId?: string | null;
  suratId?: string | null;
}

export interface InputUnggahBerkas {
  madrasahId: string;
  diunggahOlehId: string;
  kategori: KategoriBerkas;
  file: File;
  keterangan?: string | null;
  visibilitasDiminta?: VisibilitasBerkas;
  relasi?: RelasiBerkas;
}

export type HasilUnggahBerkas =
  | { ok: true; berkas: Berkas }
  | { ok: false; pesan: string };

export interface PenyimpananBerkas {
  readonly mode: string;
  simpan(input: InputUnggahBerkas): Promise<HasilUnggahBerkas>;
  ambilIsi(berkasId: string): Promise<Buffer | null>;
  hapusIsi(berkasId: string): Promise<void>;
}

class PenyimpananDatabase implements PenyimpananBerkas {
  readonly mode = "database";

  async simpan(input: InputUnggahBerkas): Promise<HasilUnggahBerkas> {
    const data = Buffer.from(await input.file.arrayBuffer());
    const validasi = validasiBerkas({
      kategori: input.kategori,
      ukuranBytes: input.file.size,
      mimeKlaim: input.file.type,
      data,
    });
    if (!validasi.ok || !validasi.tipe) {
      return { ok: false, pesan: validasi.pesan ?? "Berkas tidak valid." };
    }
    const tipe = validasi.tipe;
    const relasi = input.relasi ?? {};
    const checksum = createHash("sha256").update(data).digest("hex");

    try {
      const berkas = await prisma.$transaction(async (tx) => {
        // Serialisasi unggahan per tenant agar cek kuota tidak balapan.
        // $executeRaw: pg_advisory_xact_lock mengembalikan void yang
        // gagal dideserialisasi $queryRaw.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.madrasahId}))`;

        // Relasi wajib milik tenant yang sama.
        const cekRelasi: Array<Promise<boolean>> = [];
        if (relasi.pendaftarPPDBId) {
          cekRelasi.push(
            tx.pendaftarPPDB
              .findFirst({
                where: { id: relasi.pendaftarPPDBId, madrasahId: input.madrasahId },
                select: { id: true },
              })
              .then(Boolean),
          );
        }
        if (relasi.siswaId) {
          cekRelasi.push(
            tx.siswa
              .findFirst({
                where: { id: relasi.siswaId, madrasahId: input.madrasahId, deletedAt: null },
                select: { id: true },
              })
              .then(Boolean),
          );
        }
        if (relasi.guruId) {
          cekRelasi.push(
            tx.guru
              .findFirst({
                where: { id: relasi.guruId, madrasahId: input.madrasahId, deletedAt: null },
                select: { id: true },
              })
              .then(Boolean),
          );
        }
        if (relasi.suratId) {
          cekRelasi.push(
            tx.surat
              .findFirst({
                where: { id: relasi.suratId, madrasahId: input.madrasahId },
                select: { id: true },
              })
              .then(Boolean),
          );
        }
        if ((await Promise.all(cekRelasi)).some((sah) => !sah)) {
          throw new Error("RELASI_TIDAK_SAH");
        }

        const pemakaian = await tx.berkas.aggregate({
          where: { madrasahId: input.madrasahId, deletedAt: null },
          _sum: { ukuranBytes: true },
          _count: { _all: true },
        });
        const totalBytes = pemakaian._sum.ukuranBytes ?? 0;
        if (pemakaian._count._all >= JUMLAH_MAKS_BERKAS_TENANT) {
          throw new Error("JUMLAH_PENUH");
        }
        if (totalBytes + data.length > KUOTA_BERKAS_TENANT) {
          throw new Error("KUOTA_PENUH");
        }

        const dibuat = await tx.berkas.create({
          data: {
            madrasahId: input.madrasahId,
            kategori: input.kategori,
            namaAsli: input.file.name.slice(0, 200) || "berkas",
            namaAman: namaBerkasAman(input.file.name, tipe),
            mimeType: tipe.mimeType,
            ukuranBytes: data.length,
            visibilitas: visibilitasAman(
              input.kategori,
              input.visibilitasDiminta ?? "PRIVAT",
            ),
            keterangan: input.keterangan?.trim().slice(0, 300) || null,
            pendaftarPPDBId: relasi.pendaftarPPDBId ?? null,
            siswaId: relasi.siswaId ?? null,
            guruId: relasi.guruId ?? null,
            suratId: relasi.suratId ?? null,
            diunggahOlehId: input.diunggahOlehId,
          },
        });
        await tx.berkasIsi.create({
          data: {
            berkasId: dibuat.id,
            madrasahId: input.madrasahId,
            data,
            checksumSha256: checksum,
          },
        });
        return dibuat;
      });

      await catatAudit({
        madrasahId: input.madrasahId,
        userId: input.diunggahOlehId,
        aksi: "UNGGAH_BERKAS",
        entitas: "Berkas",
        entitasId: berkas.id,
        detail: {
          kategori: berkas.kategori,
          namaAman: berkas.namaAman,
          ukuranBytes: berkas.ukuranBytes,
          visibilitas: berkas.visibilitas,
        },
      });
      return { ok: true, berkas };
    } catch (e) {
      if (e instanceof Error && e.message === "RELASI_TIDAK_SAH") {
        return {
          ok: false,
          pesan: "Data terkait (pendaftar/siswa/guru/surat) tidak ditemukan di madrasah ini.",
        };
      }
      if (e instanceof Error && e.message === "JUMLAH_PENUH") {
        return {
          ok: false,
          pesan: `Jumlah berkas tenant sudah mencapai batas ${JUMLAH_MAKS_BERKAS_TENANT} berkas. Hapus berkas lama untuk mengunggah lagi.`,
        };
      }
      if (e instanceof Error && e.message === "KUOTA_PENUH") {
        return {
          ok: false,
          pesan: `Kuota penyimpanan tenant (${formatUkuran(KUOTA_BERKAS_TENANT)}) tidak cukup untuk berkas ini. Hapus berkas lama atau hubungi operator untuk jalur object storage.`,
        };
      }
      throw e;
    }
  }

  async ambilIsi(berkasId: string): Promise<Buffer | null> {
    const isi = await prisma.berkasIsi.findUnique({
      where: { berkasId },
      select: { data: true },
    });
    return isi ? Buffer.from(isi.data) : null;
  }

  async hapusIsi(berkasId: string): Promise<void> {
    await prisma.berkasIsi.deleteMany({ where: { berkasId } });
  }
}

export const penyimpananBerkas: PenyimpananBerkas = new PenyimpananDatabase();

export async function pemakaianBerkasTenant(madrasahId: string) {
  const hasil = await prisma.berkas.aggregate({
    where: { madrasahId, deletedAt: null },
    _sum: { ukuranBytes: true },
    _count: { _all: true },
  });
  return {
    jumlah: hasil._count._all,
    totalBytes: hasil._sum.ukuranBytes ?? 0,
    kuotaBytes: KUOTA_BERKAS_TENANT,
    jumlahMaks: JUMLAH_MAKS_BERKAS_TENANT,
  };
}

/**
 * Ambil berkas + isi untuk rute unduh/lihat dengan seluruh cek akses:
 * tenant, role, entitlement, dan status landing untuk berkas publik.
 * Mengembalikan null untuk semua penolakan (rute menjawab 404 agar
 * keberadaan berkas privat tenant lain tidak bocor).
 */
export async function ambilBerkasTerizinkan(
  berkasId: string,
  sesi: { madrasahId: string; role: Role; userId?: string } | null,
): Promise<{ berkas: Berkas; data: Buffer; publik: boolean } | null> {
  const berkas = await prisma.berkas.findFirst({
    where: { id: berkasId, deletedAt: null },
  });
  if (!berkas) return null;

  const [uploadAktif, landingAktif, landing, madrasah] = await Promise.all([
    tenantPunyaFitur(berkas.madrasahId, "UPLOAD_BERKAS"),
    tenantPunyaFitur(berkas.madrasahId, "LANDING_PAGE_MADRASAH"),
    prisma.landingMadrasah.findUnique({
      where: { madrasahId: berkas.madrasahId },
      select: { status: true },
    }),
    prisma.madrasah.findFirst({
      where: { id: berkas.madrasahId, deletedAt: null },
      select: { statusLangganan: true, hapusDimintaAt: true },
    }),
  ]);
  if (!madrasah) return null;

  const landingTerbit =
    landing?.status === "TERBIT" &&
    madrasah.statusLangganan !== "NONAKTIF" &&
    !madrasah.hapusDimintaAt;
  const publik =
    berkas.visibilitas === "PUBLIK" && landingAktif && landingTerbit;

  if (
    !bolehAksesBerkas({
      kategori: berkas.kategori,
      visibilitas: berkas.visibilitas,
      madrasahIdBerkas: berkas.madrasahId,
      uploadAktif,
      landingAktif,
      landingTerbit,
      sesi,
      diunggahOlehId: berkas.diunggahOlehId,
    })
  ) {
    return null;
  }

  const data = await penyimpananBerkas.ambilIsi(berkas.id);
  if (!data) return null;
  return { berkas, data, publik };
}
