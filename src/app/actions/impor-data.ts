"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";
import { getTahunAjaranAktif } from "@/lib/konteks";
import { normalisasiNomorWhatsApp } from "@/lib/whatsapp";
import {
  bacaPayloadImpor,
  buatPayloadImpor,
  decodeCsvBytes,
  ImporDataError,
  isJenisImpor,
  JENIS_IMPOR_LIST,
  konteksValidasiKosong,
  MAKS_UKURAN_BERKAS_IMPOR,
  parseCsv,
  petakanTabel,
  validasiImpor,
  type BarisImpor,
  type DataImpor,
  type GuruImpor,
  type JenisImpor,
  type KonteksValidasiImpor,
  type MapelImpor,
  type RombelImpor,
  type SiswaImpor,
} from "@/lib/impor-data";
import { parseXlsx } from "@/lib/impor-xlsx";

/**
 * Impor data master — Admin tenant saja. Operator bantuan ditolak
 * (larangBantuan) mengikuti pola aksi admin sensitif lain (pengguna,
 * berkas, landing): impor massal adalah kewenangan admin sekolah/madrasah.
 *
 * Alur: unggah -> pratinjau validasi per baris -> impor baris valid.
 * Payload pratinjau dikirim ulang oleh form, tetapi SELALU divalidasi
 * ulang di server dengan konteks tenant terbaru sebelum disimpan, jadi
 * payload yang diubah di browser tidak melewati aturan apa pun.
 * Upsert idempoten per tenant: data lama diperbarui (tidak dihapus),
 * sel kosong tidak mengubah nilai lama, tiap baris dalam transaksinya
 * sendiri sehingga satu baris gagal tidak membatalkan baris lain.
 */

export interface BarisPratinjauImpor {
  nomor: number;
  ringkasan: string;
  valid: boolean;
  aksi: "baru" | "perbarui" | null;
  errors: string[];
}

export interface StateImporData {
  tahap: "awal" | "pratinjau" | "selesai";
  jenis: JenisImpor;
  namaBerkas?: string;
  pesanError?: string;
  peringatan?: string[];
  ringkasan?: { total: number; valid: number; error: number; baru: number; perbarui: number };
  baris?: BarisPratinjauImpor[];
  payload?: string;
  hasil?: {
    dibuat: number;
    diperbarui: number;
    gagal: number;
    detailGagal: { nomor: number; ringkasan: string; pesan: string }[];
  };
}

const ENTITAS_AUDIT: Record<JenisImpor, string> = {
  siswa: "Siswa",
  guru: "Guru",
  rombel: "Rombel",
  mapel: "MataPelajaran",
};

interface KonteksDb {
  konteks: KonteksValidasiImpor;
  tahunAktif: { id: string; nama: string } | null;
  jenjangIdPerKode: Map<string, string>;
  /** `${kodeJenjang}|${namaTingkat huruf kecil}` -> id tingkat. */
  tingkatIdPerKunci: Map<string, string>;
  /** `${tingkatId}|${namaRombel huruf kecil}` -> id rombel tahun aktif. */
  rombelIdPerKunci: Map<string, string>;
}

async function muatKonteksDb(madrasahId: string, jenis: JenisImpor): Promise<KonteksDb> {
  const konteks = konteksValidasiKosong();
  const [jenjangAktif, tahunAktif] = await Promise.all([
    prisma.jenjang.findMany({
      where: { madrasahId, isAktif: true, deletedAt: null },
      select: { id: true, kode: true },
    }),
    getTahunAjaranAktif(madrasahId),
  ]);
  konteks.jenjangAktif = jenjangAktif.map((j) => j.kode);
  konteks.tahunAktifAda = Boolean(tahunAktif);
  const jenjangIdPerKode = new Map(jenjangAktif.map((j) => [j.kode, j.id]));
  const tingkatIdPerKunci = new Map<string, string>();
  const rombelIdPerKunci = new Map<string, string>();

  if (jenis === "siswa") {
    const [daftarSiswa, daftarRombel] = await Promise.all([
      // Termasuk soft-deleted: kunci unik database tetap berlaku, dan
      // impor ulang menghidupkan kembali data yang pernah dihapus.
      prisma.siswa.findMany({
        where: { madrasahId },
        select: { id: true, nis: true, nisn: true },
      }),
      tahunAktif
        ? prisma.rombel.findMany({
            where: {
              madrasahId,
              tahunAjaranId: tahunAktif.id,
              deletedAt: null,
              tingkat: { deletedAt: null, jenjang: { isAktif: true, deletedAt: null } },
            },
            select: {
              id: true,
              nama: true,
              tingkat: { select: { nama: true, jenjang: { select: { kode: true } } } },
            },
          })
        : Promise.resolve([]),
    ]);
    for (const s of daftarSiswa) {
      if (s.nis) konteks.siswaIdPerNis.set(s.nis, s.id);
      if (s.nisn) konteks.siswaIdPerNisn.set(s.nisn, s.id);
    }
    konteks.rombelTahunAktif = daftarRombel.map((r) => ({
      id: r.id,
      nama: r.nama,
      tingkatNama: r.tingkat.nama,
      jenjangKode: r.tingkat.jenjang.kode,
    }));
  } else if (jenis === "guru") {
    const daftarGuru = await prisma.guru.findMany({
      where: { madrasahId },
      select: { id: true, nip: true, email: true },
    });
    for (const g of daftarGuru) {
      if (g.nip) konteks.guruIdPerNip.set(g.nip, g.id);
      if (g.email) {
        const email = g.email.toLowerCase();
        if (konteks.guruIdPerEmail.has(email)) konteks.emailGuruAmbigu.add(email);
        else konteks.guruIdPerEmail.set(email, g.id);
      }
    }
  } else if (jenis === "rombel") {
    const [daftarTingkat, daftarRombel] = await Promise.all([
      prisma.tingkat.findMany({
        where: { madrasahId },
        select: { id: true, nama: true, jenjang: { select: { kode: true } } },
      }),
      tahunAktif
        ? prisma.rombel.findMany({
            where: { madrasahId, tahunAjaranId: tahunAktif.id },
            select: {
              id: true,
              nama: true,
              tingkatId: true,
              tingkat: {
                select: { nama: true, jenjang: { select: { kode: true, isAktif: true } } },
              },
            },
          })
        : Promise.resolve([]),
    ]);
    for (const t of daftarTingkat) {
      tingkatIdPerKunci.set(`${t.jenjang.kode}|${t.nama.toLowerCase()}`, t.id);
    }
    for (const r of daftarRombel) {
      rombelIdPerKunci.set(`${r.tingkatId}|${r.nama.toLowerCase()}`, r.id);
      if (r.tingkat.jenjang.isAktif) {
        konteks.rombelAda.add(
          `${r.tingkat.jenjang.kode.toLowerCase()}|${r.tingkat.nama.toLowerCase()}|${r.nama.toLowerCase()}`,
        );
      }
    }
  } else {
    const daftarMapel = await prisma.mataPelajaran.findMany({
      where: { madrasahId },
      select: { id: true, kode: true },
    });
    for (const m of daftarMapel) {
      const kode = m.kode.toUpperCase();
      if (konteks.mapelIdPerKode.has(kode)) konteks.kodeMapelAmbigu.add(kode);
      else konteks.mapelIdPerKode.set(kode, m.id);
    }
  }

  return {
    konteks,
    tahunAktif: tahunAktif ? { id: tahunAktif.id, nama: tahunAktif.nama } : null,
    jenjangIdPerKode,
    tingkatIdPerKunci,
    rombelIdPerKunci,
  };
}

function ringkasBaris(baris: BarisImpor[]): StateImporData["ringkasan"] {
  return {
    total: baris.length,
    valid: baris.filter((b) => b.data).length,
    error: baris.filter((b) => !b.data).length,
    baru: baris.filter((b) => b.aksi === "baru").length,
    perbarui: baris.filter((b) => b.aksi === "perbarui").length,
  };
}

function kePratinjau(baris: BarisImpor[]): BarisPratinjauImpor[] {
  return baris.map((b) => ({
    nomor: b.nomor,
    ringkasan: b.ringkasan,
    valid: Boolean(b.data),
    aksi: b.aksi,
    errors: b.errors,
  }));
}

async function bacaBerkasUnggahan(formData: FormData): Promise<{
  namaBerkas: string;
  tabel: string[][];
}> {
  const berkas = formData.get("berkas");
  if (!(berkas instanceof File) || berkas.size === 0) {
    throw new ImporDataError("Pilih berkas CSV atau XLSX terlebih dahulu.");
  }
  if (berkas.size > MAKS_UKURAN_BERKAS_IMPOR) {
    throw new ImporDataError("Ukuran berkas melebihi batas 2 MB.");
  }
  const namaBerkas = berkas.name.slice(0, 200);
  const ekstensi = namaBerkas.toLowerCase().split(".").pop();
  const bytes = new Uint8Array(await berkas.arrayBuffer());
  const magicZip = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (ekstensi === "xlsx") {
    if (!magicZip) throw new ImporDataError("Berkas .xlsx tidak valid (isi bukan XLSX).");
    return { namaBerkas, tabel: parseXlsx(bytes) };
  }
  if (ekstensi === "csv") {
    if (magicZip) {
      throw new ImporDataError("Isi berkas adalah XLSX/ZIP tetapi namanya .csv. Perbaiki ekstensinya.");
    }
    return { namaBerkas, tabel: parseCsv(decodeCsvBytes(bytes)) };
  }
  throw new ImporDataError("Format berkas harus .csv atau .xlsx.");
}

// ---------------------------------------------------------------------------
// Upsert per baris (masing-masing satu transaksi)
// ---------------------------------------------------------------------------

async function imporSiswa(
  madrasahId: string,
  data: SiswaImpor,
  ctx: KonteksDb,
): Promise<"dibuat" | "diperbarui"> {
  const existingId =
    (data.nis ? ctx.konteks.siswaIdPerNis.get(data.nis) : undefined) ??
    (data.nisn ? ctx.konteks.siswaIdPerNisn.get(data.nisn) : undefined) ??
    null;
  const tanggalLahir = data.tanggalLahir ? new Date(`${data.tanggalLahir}T00:00:00.000Z`) : null;

  const hasil = await prisma.$transaction(async (tx) => {
    const siswa = existingId
      ? await tx.siswa.update({
          where: { id: existingId },
          data: {
            nama: data.nama,
            deletedAt: null,
            ...(data.nis ? { nis: data.nis } : {}),
            ...(data.nisn ? { nisn: data.nisn } : {}),
            ...(data.jenisKelamin ? { jenisKelamin: data.jenisKelamin } : {}),
            ...(tanggalLahir ? { tanggalLahir } : {}),
            ...(data.status ? { status: data.status as never } : {}),
            ...(data.alamat ? { alamat: data.alamat } : {}),
            ...(data.telepon ? { telepon: data.telepon } : {}),
            ...(data.noWhatsApp ? { noWhatsApp: data.noWhatsApp } : {}),
          },
        })
      : await tx.siswa.create({
          data: {
            madrasahId,
            nama: data.nama,
            nis: data.nis,
            nisn: data.nisn,
            jenisKelamin: data.jenisKelamin,
            tanggalLahir,
            status: (data.status ?? "AKTIF") as never,
            alamat: data.alamat,
            telepon: data.telepon,
            noWhatsApp: data.noWhatsApp,
          },
        });

    if (data.namaWali || data.hubunganWali || data.teleponWali || data.noWhatsAppWali) {
      const waliAda = await tx.waliMurid.findFirst({
        where: { madrasahId, siswaId: siswa.id, deletedAt: null },
        orderBy: { createdAt: "asc" },
      });
      if (waliAda) {
        await tx.waliMurid.update({
          where: { id: waliAda.id },
          data: {
            ...(data.namaWali ? { nama: data.namaWali } : {}),
            ...(data.hubunganWali ? { hubungan: data.hubunganWali } : {}),
            ...(data.teleponWali ? { telepon: data.teleponWali } : {}),
            ...(data.noWhatsAppWali ? { noWhatsApp: data.noWhatsAppWali } : {}),
          },
        });
      } else {
        await tx.waliMurid.create({
          data: {
            madrasahId,
            siswaId: siswa.id,
            nama: data.namaWali ?? `Wali ${data.nama}`,
            hubungan: data.hubunganWali,
            telepon: data.teleponWali ?? data.noWhatsAppWali,
            noWhatsApp:
              data.noWhatsAppWali ?? normalisasiNomorWhatsApp(data.teleponWali),
          },
        });
      }
    }

    if (data.rombelId && ctx.tahunAktif) {
      await tx.penempatanSiswa.upsert({
        where: {
          siswaId_tahunAjaranId: { siswaId: siswa.id, tahunAjaranId: ctx.tahunAktif.id },
        },
        create: {
          madrasahId,
          siswaId: siswa.id,
          rombelId: data.rombelId,
          tahunAjaranId: ctx.tahunAktif.id,
        },
        update: { rombelId: data.rombelId },
      });
    }
    return siswa.id;
  });

  if (data.nis) ctx.konteks.siswaIdPerNis.set(data.nis, hasil);
  if (data.nisn) ctx.konteks.siswaIdPerNisn.set(data.nisn, hasil);
  return existingId ? "diperbarui" : "dibuat";
}

async function imporGuru(
  madrasahId: string,
  data: GuruImpor,
  ctx: KonteksDb,
): Promise<"dibuat" | "diperbarui"> {
  const existingId =
    (data.nip ? ctx.konteks.guruIdPerNip.get(data.nip) : undefined) ??
    (data.email ? ctx.konteks.guruIdPerEmail.get(data.email) : undefined) ??
    null;
  const tanggalLahir = data.tanggalLahir ? new Date(`${data.tanggalLahir}T00:00:00.000Z`) : null;

  const hasil = await prisma.$transaction(async (tx) => {
    const guru = existingId
      ? await tx.guru.update({
          where: { id: existingId },
          data: {
            nama: data.nama,
            deletedAt: null,
            ...(data.nip ? { nip: data.nip } : {}),
            ...(data.email ? { email: data.email } : {}),
            ...(data.jenisKelamin ? { jenisKelamin: data.jenisKelamin } : {}),
            ...(tanggalLahir ? { tanggalLahir } : {}),
            ...(data.telepon ? { telepon: data.telepon } : {}),
            ...(data.alamat ? { alamat: data.alamat } : {}),
            ...(data.isAktif !== null ? { isAktif: data.isAktif } : {}),
          },
        })
      : await tx.guru.create({
          data: {
            madrasahId,
            nama: data.nama,
            nip: data.nip,
            email: data.email,
            jenisKelamin: data.jenisKelamin,
            tanggalLahir,
            telepon: data.telepon,
            alamat: data.alamat,
            isAktif: data.isAktif ?? true,
          },
        });
    return guru.id;
  });

  if (data.nip) ctx.konteks.guruIdPerNip.set(data.nip, hasil);
  if (data.email) ctx.konteks.guruIdPerEmail.set(data.email, hasil);
  return existingId ? "diperbarui" : "dibuat";
}

async function imporRombel(
  madrasahId: string,
  data: RombelImpor,
  ctx: KonteksDb,
): Promise<"dibuat" | "diperbarui"> {
  const jenjangId = ctx.jenjangIdPerKode.get(data.jenjangKode);
  if (!jenjangId || !ctx.tahunAktif) {
    throw new ImporDataError("Jenjang aktif atau tahun ajaran aktif berubah. Ulangi pratinjau.");
  }
  const tahunAktifId = ctx.tahunAktif.id;
  const kunciTingkat = `${data.jenjangKode}|${data.tingkatNama.toLowerCase()}`;
  const tingkatAdaId = ctx.tingkatIdPerKunci.get(kunciTingkat);

  const hasil = await prisma.$transaction(async (tx) => {
    const tingkat = tingkatAdaId
      ? await tx.tingkat.update({
          where: { id: tingkatAdaId },
          data: { deletedAt: null },
        })
      : await tx.tingkat.create({
          data: {
            madrasahId,
            jenjangId,
            nama: data.tingkatNama,
            urutan: Number(data.tingkatNama.match(/\d+/)?.[0] ?? 0),
          },
        });

    const kunciRombel = `${tingkat.id}|${data.rombelNama.toLowerCase()}`;
    const rombelAdaId = ctx.rombelIdPerKunci.get(kunciRombel);
    const rombel = rombelAdaId
      ? await tx.rombel.update({
          where: { id: rombelAdaId },
          data: {
            nama: data.rombelNama,
            deletedAt: null,
            ...(data.kapasitas !== null ? { kapasitas: data.kapasitas } : {}),
          },
        })
      : await tx.rombel.create({
          data: {
            madrasahId,
            tingkatId: tingkat.id,
            tahunAjaranId: tahunAktifId,
            nama: data.rombelNama,
            kapasitas: data.kapasitas,
          },
        });
    return { tingkatId: tingkat.id, rombelId: rombel.id, rombelAda: Boolean(rombelAdaId) };
  });

  ctx.tingkatIdPerKunci.set(kunciTingkat, hasil.tingkatId);
  ctx.rombelIdPerKunci.set(
    `${hasil.tingkatId}|${data.rombelNama.toLowerCase()}`,
    hasil.rombelId,
  );
  return hasil.rombelAda ? "diperbarui" : "dibuat";
}

async function imporMapel(
  madrasahId: string,
  data: MapelImpor,
  ctx: KonteksDb,
): Promise<"dibuat" | "diperbarui"> {
  const existingId = ctx.konteks.mapelIdPerKode.get(data.kode) ?? null;
  const hasil = await prisma.$transaction(async (tx) => {
    const mapel = existingId
      ? await tx.mataPelajaran.update({
          where: { id: existingId },
          data: {
            kode: data.kode,
            nama: data.nama,
            deletedAt: null,
            ...(data.kelompok ? { kelompok: data.kelompok } : {}),
          },
        })
      : await tx.mataPelajaran.create({
          data: { madrasahId, kode: data.kode, nama: data.nama, kelompok: data.kelompok },
        });
    return mapel.id;
  });
  ctx.konteks.mapelIdPerKode.set(data.kode, hasil);
  return existingId ? "diperbarui" : "dibuat";
}

async function imporBaris(
  jenis: JenisImpor,
  madrasahId: string,
  data: DataImpor,
  ctx: KonteksDb,
): Promise<"dibuat" | "diperbarui"> {
  switch (jenis) {
    case "siswa":
      return imporSiswa(madrasahId, data as SiswaImpor, ctx);
    case "guru":
      return imporGuru(madrasahId, data as GuruImpor, ctx);
    case "rombel":
      return imporRombel(madrasahId, data as RombelImpor, ctx);
    case "mapel":
      return imporMapel(madrasahId, data as MapelImpor, ctx);
  }
}

// ---------------------------------------------------------------------------
// Aksi utama: pratinjau / impor
// ---------------------------------------------------------------------------

export async function prosesImporData(
  _sebelumnya: StateImporData,
  formData: FormData,
): Promise<StateImporData> {
  const session = await requireRole(["ADMIN_MADRASAH"], { larangBantuan: true });
  const jenisMentah = String(formData.get("jenis") ?? "");
  const jenis: JenisImpor = isJenisImpor(jenisMentah) ? jenisMentah : "siswa";
  const intent = String(formData.get("intent") ?? "pratinjau");

  try {
    if (intent === "impor") {
      const { rekaman } = bacaPayloadImpor(String(formData.get("payload") ?? ""), jenis);
      const namaBerkas = String(formData.get("namaBerkas") ?? "").slice(0, 200) || undefined;
      const ctx = await muatKonteksDb(session.madrasahId, jenis);
      const baris = validasiImpor(jenis, rekaman, ctx.konteks);

      let dibuat = 0;
      let diperbarui = 0;
      const detailGagal: { nomor: number; ringkasan: string; pesan: string }[] = [];
      for (const b of baris) {
        if (!b.data) continue; // baris error pratinjau dilewati
        try {
          const hasil = await imporBaris(jenis, session.madrasahId, b.data, ctx);
          if (hasil === "dibuat") dibuat++;
          else diperbarui++;
        } catch (e) {
          const pesan =
            e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"
              ? "Data bentrok dengan data yang sudah ada (kunci unik). Periksa baris ini."
              : e instanceof ImporDataError
                ? e.message
                : "Gagal menyimpan baris ini. Periksa datanya lalu coba lagi.";
          detailGagal.push({ nomor: b.nomor, ringkasan: b.ringkasan, pesan });
        }
      }
      const gagal = detailGagal.length;

      await catatAudit({
        madrasahId: session.madrasahId,
        userId: session.userId,
        aksi: "IMPOR_DATA",
        entitas: ENTITAS_AUDIT[jenis],
        detail: {
          jenis,
          namaBerkas: namaBerkas ?? null,
          totalBaris: baris.length,
          barisValid: baris.filter((b) => b.data).length,
          barisError: baris.filter((b) => !b.data).length,
          dibuat,
          diperbarui,
          gagal,
        },
      });

      revalidatePath("/impor-data");
      const pathMaster = JENIS_IMPOR_LIST.find((j) => j.jenis === jenis)?.pathMaster;
      if (pathMaster) revalidatePath(pathMaster);

      return {
        tahap: "selesai",
        jenis,
        namaBerkas,
        ringkasan: ringkasBaris(baris),
        hasil: { dibuat, diperbarui, gagal, detailGagal: detailGagal.slice(0, 50) },
      };
    }

    // Pratinjau ulang tanpa berkas baru: pakai payload pratinjau sebelumnya
    // (input berkas kosong setelah pengiriman form pertama).
    const berkasMentah = formData.get("berkas");
    const payloadLama = String(formData.get("payload") ?? "");
    if (!(berkasMentah instanceof File) || berkasMentah.size === 0) {
      if (payloadLama) {
        const { kolom, rekaman } = bacaPayloadImpor(payloadLama, jenis);
        const ctx = await muatKonteksDb(session.madrasahId, jenis);
        const baris = validasiImpor(jenis, rekaman, ctx.konteks);
        return {
          tahap: "pratinjau",
          jenis,
          namaBerkas: String(formData.get("namaBerkas") ?? "").slice(0, 200) || undefined,
          ringkasan: ringkasBaris(baris),
          baris: kePratinjau(baris),
          payload: buatPayloadImpor(jenis, kolom, rekaman),
        };
      }
      throw new ImporDataError("Pilih berkas CSV atau XLSX terlebih dahulu.");
    }

    // Pratinjau: baca berkas, petakan header, validasi per baris.
    const { namaBerkas, tabel } = await bacaBerkasUnggahan(formData);
    const { kolom, rekaman, peringatan } = petakanTabel(jenis, tabel);
    const ctx = await muatKonteksDb(session.madrasahId, jenis);
    const baris = validasiImpor(jenis, rekaman, ctx.konteks);
    return {
      tahap: "pratinjau",
      jenis,
      namaBerkas,
      peringatan,
      ringkasan: ringkasBaris(baris),
      baris: kePratinjau(baris),
      payload: buatPayloadImpor(jenis, kolom, rekaman),
    };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ImporDataError) {
      return { tahap: "awal", jenis, pesanError: e.message };
    }
    console.error("impor-data gagal:", e);
    return {
      tahap: "awal",
      jenis,
      pesanError: "Terjadi kesalahan saat memproses berkas. Coba lagi; bila berulang, periksa format berkasnya.",
    };
  }
}
