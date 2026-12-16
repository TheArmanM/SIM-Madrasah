"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { JenisKelamin, Role, StatusPendaftarPPDB } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { catatAudit } from "@/lib/audit";
import { parseTanggal, tanggalHariIni } from "@/lib/kegiatan";
import { STATUS_PENDAFTAR_LIST, STATUS_PENGISI_KUOTA } from "@/lib/ppdb";
import { notifikasiUntukRole } from "@/lib/notifikasi";
import { normalisasiNomorWhatsApp } from "@/lib/whatsapp";
import {
  buatAntreanPpdbDiterima,
  whatsappAktif,
} from "@/lib/antrean-whatsapp";

// Tahap 4 PPDB: admin & tata usaha menulis, kepala madrasah melihat.
// Pendaftaran publik divalidasi dari slug madrasah, bukan madrasahId input.
const ROLE_TULIS: Role[] = ["ADMIN_MADRASAH", "TATA_USAHA"];

function gagal(path: string, pesan: string): never {
  const pemisah = path.includes("?") ? "&" : "?";
  redirect(`${path}${pemisah}error=${encodeURIComponent(pesan)}`);
}

function selesai(path: string, pesan: string): never {
  const pemisah = path.includes("?") ? "&" : "?";
  revalidatePath(path.split("?")[0]);
  redirect(`${path}${pemisah}sukses=${encodeURIComponent(pesan)}`);
}

function teks(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function teksOpsional(formData: FormData, key: string): string | null {
  const v = teks(formData, key);
  return v === "" ? null : v;
}

export async function buatGelombangPPDB(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const madrasahId = session.madrasahId;
  const path = "/ppdb";
  const tahunAjaranId = teks(formData, "tahunAjaranId");
  const jenjangId = teksOpsional(formData, "jenjangId");
  const nama = teks(formData, "nama");
  const tanggalMulai = parseTanggal(teks(formData, "tanggalMulai"));
  const tanggalSelesai = parseTanggal(teks(formData, "tanggalSelesai"));
  const kuota = Number(teks(formData, "kuota"));
  const isAktif = formData.get("isAktif") === "on";

  if (!nama) gagal(path, "Nama gelombang wajib diisi.");
  if (!tanggalMulai || !tanggalSelesai) gagal(path, "Tanggal gelombang tidak valid.");
  if (tanggalSelesai < tanggalMulai) {
    gagal(path, "Tanggal selesai tidak boleh sebelum tanggal mulai.");
  }
  if (!Number.isInteger(kuota) || kuota < 1) {
    gagal(path, "Kuota harus bilangan bulat minimal 1.");
  }
  const [tahunAjaran, jenjang] = await Promise.all([
    prisma.tahunAjaran.findFirst({
      where: { id: tahunAjaranId, madrasahId, deletedAt: null },
    }),
    jenjangId
      ? prisma.jenjang.findFirst({
          where: { id: jenjangId, madrasahId, deletedAt: null, isAktif: true },
        })
      : Promise.resolve(null),
  ]);
  if (!tahunAjaran || (jenjangId && !jenjang)) {
    gagal(path, "Tahun ajaran atau jenjang tidak valid.");
  }

  const dibuat = await prisma.gelombangPPDB.create({
    data: {
      madrasahId,
      tahunAjaranId: tahunAjaran.id,
      jenjangId: jenjang?.id ?? null,
      nama,
      tanggalMulai,
      tanggalSelesai,
      kuota,
      isAktif,
    },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "BUAT",
    entitas: "GelombangPPDB",
    entitasId: dibuat.id,
    detail: { nama, kuota },
  });
  selesai(path, `Gelombang ${nama} dibuat.`);
}

export async function ubahGelombangPPDB(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const madrasahId = session.madrasahId;
  const path = "/ppdb";
  const gelombangId = teks(formData, "gelombangId");
  const kuota = Number(teks(formData, "kuota"));
  const isAktif = formData.get("isAktif") === "on";

  if (!Number.isInteger(kuota) || kuota < 1) {
    gagal(path, "Kuota harus bilangan bulat minimal 1.");
  }
  const gelombang = await prisma.gelombangPPDB.findFirst({
    where: { id: gelombangId, madrasahId },
  });
  if (!gelombang) gagal(path, "Gelombang tidak ditemukan.");

  const terisi = await prisma.pendaftarPPDB.count({
    where: {
      madrasahId,
      gelombangId: gelombang.id,
      status: { in: STATUS_PENGISI_KUOTA },
    },
  });
  if (kuota < terisi) {
    gagal(
      path,
      `Kuota tidak boleh lebih kecil dari yang sudah terisi (${terisi}).`,
    );
  }

  await prisma.gelombangPPDB.update({
    where: { id: gelombang.id },
    data: { kuota, isAktif },
  });
  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "GelombangPPDB",
    entitasId: gelombang.id,
    detail: { nama: gelombang.nama, kuota, isAktif },
  });
  selesai(path, `Gelombang ${gelombang.nama} diperbarui: kuota ${kuota}.`);
}

/** Pendaftaran publik; slug terikat dari URL, bukan dari input form. */
export async function daftarPPDBPublik(
  slug: string,
  formData: FormData,
): Promise<void> {
  const path = `/ppdb/${slug}`;
  // Honeypot anti-bot sederhana: manusia tidak mengisi kolom tersembunyi ini.
  if (teks(formData, "website")) gagal(path, "Pendaftaran tidak dapat diproses.");

  const madrasah = await prisma.madrasah.findFirst({
    where: { slug, deletedAt: null, statusLangganan: { not: "NONAKTIF" }, hapusDimintaAt: null },
  });
  if (!madrasah) gagal("/", "Madrasah tidak ditemukan.");

  const gelombangId = teks(formData, "gelombangId");
  const nama = teks(formData, "nama");
  const nisn = teksOpsional(formData, "nisn");
  const tanggalLahirStr = teksOpsional(formData, "tanggalLahir");
  const jenisKelaminStr = teksOpsional(formData, "jenisKelamin");
  const namaWali = teks(formData, "namaWali");
  const teleponWali = teks(formData, "teleponWali");
  const email = teksOpsional(formData, "email");

  if (!nama || !namaWali || !teleponWali) {
    gagal(path, "Nama calon siswa, nama wali, dan telepon wali wajib diisi.");
  }
  const noWhatsAppWali = normalisasiNomorWhatsApp(teleponWali);
  if (!noWhatsAppWali) {
    gagal(path, "Nomor telepon/WhatsApp wali tidak valid. Gunakan format 08... atau +62 8...");
  }
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    gagal(path, "Alamat email tidak valid.");
  }
  const tanggalLahir = tanggalLahirStr ? parseTanggal(tanggalLahirStr) : null;
  if (tanggalLahirStr && !tanggalLahir) gagal(path, "Tanggal lahir tidak valid.");
  const jenisKelamin =
    jenisKelaminStr === "LAKI_LAKI" || jenisKelaminStr === "PEREMPUAN"
      ? (jenisKelaminStr as JenisKelamin)
      : null;
  if (jenisKelaminStr && !jenisKelamin) gagal(path, "Jenis kelamin tidak valid.");

  const gelombang = await prisma.gelombangPPDB.findFirst({
    where: {
      id: gelombangId,
      madrasahId: madrasah.id,
      OR: [
        { jenjang: { isAktif: true, deletedAt: null } },
        {
          jenjangId: null,
          madrasah: { jenjang: { some: { isAktif: true, deletedAt: null } } },
        },
      ],
    },
    include: { tahunAjaran: { select: { nama: true } } },
  });
  const hariIni = parseTanggal(tanggalHariIni())!;
  if (!gelombang || !gelombang.isAktif || gelombang.tanggalSelesai < hariIni) {
    gagal(path, "Gelombang pendaftaran tidak aktif atau sudah ditutup.");
  }

  const tahun =
    gelombang.tahunAjaran.nama.match(/\d{4}/)?.[0] ??
    String(new Date().getFullYear());
  // Nomor urut per madrasah; ulangi bila tabrakan dengan pendaftaran bersamaan.
  let nomorPendaftaran = "";
  for (let percobaan = 0; percobaan < 5; percobaan++) {
    const jumlah = await prisma.pendaftarPPDB.count({
      where: { madrasahId: madrasah.id },
    });
    nomorPendaftaran = `PPDB-${tahun}-${String(jumlah + 1 + percobaan).padStart(4, "0")}`;
    try {
      const dibuat = await prisma.pendaftarPPDB.create({
        data: {
          madrasahId: madrasah.id,
          gelombangId: gelombang.id,
          nomorPendaftaran,
          nama,
          nisn,
          tanggalLahir,
          jenisKelamin,
          asalSekolah: teksOpsional(formData, "asalSekolah"),
          namaWali,
          teleponWali,
          noWhatsAppWali,
          email,
          alamat: teksOpsional(formData, "alamat"),
        },
      });
      await catatAudit({
        madrasahId: madrasah.id,
        aksi: "BUAT",
        entitas: "PendaftarPPDB",
        entitasId: dibuat.id,
        detail: { nomorPendaftaran, gelombang: gelombang.nama },
      });
      break;
    } catch (e) {
      const kode = (e as { code?: string }).code;
      if (kode !== "P2002" || percobaan === 4) {
        gagal(path, "Pendaftaran gagal disimpan. Silakan coba lagi.");
      }
    }
  }
  redirect(
    `${path}?sukses=${encodeURIComponent(
      `Pendaftaran berhasil. Nomor pendaftaran Anda: ${nomorPendaftaran}. Simpan nomor ini untuk pengecekan ke madrasah.`,
    )}`,
  );
}

export async function perbaruiPendaftarPPDB(
  pendaftarId: string,
  formData: FormData,
): Promise<void> {
  const session = await requireRole(ROLE_TULIS);
  const madrasahId = session.madrasahId;
  const path = `/ppdb/${pendaftarId}`;
  const status = teks(formData, "status") as StatusPendaftarPPDB;
  if (!STATUS_PENDAFTAR_LIST.includes(status)) gagal(path, "Status tidak valid.");
  const rombelId = teksOpsional(formData, "rombelId");

  const pendaftar = await prisma.pendaftarPPDB.findFirst({
    where: { id: pendaftarId, madrasahId },
    include: { gelombang: true },
  });
  if (!pendaftar) gagal("/ppdb", "Pendaftar tidak ditemukan.");

  const rombel = rombelId
    ? await prisma.rombel.findFirst({
        where: {
          id: rombelId,
          madrasahId,
          deletedAt: null,
          tingkat: { jenjang: { isAktif: true, deletedAt: null } },
          ...(pendaftar.gelombang.jenjangId
            ? { tingkat: { jenjangId: pendaftar.gelombang.jenjangId, jenjang: { isAktif: true, deletedAt: null } } }
            : {}),
        },
      })
    : null;
  if (rombelId && !rombel) gagal(path, "Rombel tidak valid.");
  if (rombel && rombel.tahunAjaranId !== pendaftar.gelombang.tahunAjaranId) {
    gagal(path, "Rombel tersebut bukan rombel tahun ajaran gelombang ini.");
  }

  const masukKuota = STATUS_PENGISI_KUOTA.includes(status);
  const sudahTerhitung = STATUS_PENGISI_KUOTA.includes(pendaftar.status);
  if (masukKuota && !sudahTerhitung) {
    const terisi = await prisma.pendaftarPPDB.count({
      where: {
        madrasahId,
        gelombangId: pendaftar.gelombangId,
        status: { in: STATUS_PENGISI_KUOTA },
      },
    });
    if (terisi >= pendaftar.gelombang.kuota) {
      gagal(
        path,
        `Kuota gelombang ${pendaftar.gelombang.nama} sudah penuh (${terisi}/${pendaftar.gelombang.kuota}). Pendaftar tidak dapat diterima.`,
      );
    }
  }

  const teleponWaliBaru = teksOpsional(formData, "teleponWali");
  const noWhatsAppWaliBaru = teleponWaliBaru
    ? normalisasiNomorWhatsApp(teleponWaliBaru)
    : null;
  if (teleponWaliBaru && !noWhatsAppWaliBaru) {
    gagal(path, "Nomor telepon/WhatsApp wali tidak valid. Gunakan format 08... atau +62 8...");
  }
  const dataBerkas = {
    ...(teleponWaliBaru
      ? { teleponWali: teleponWaliBaru, noWhatsAppWali: noWhatsAppWaliBaru }
      : {}),
    berkasKk: formData.get("berkasKk") === "on",
    berkasAkta: formData.get("berkasAkta") === "on",
    berkasIjazah: formData.get("berkasIjazah") === "on",
    berkasFoto: formData.get("berkasFoto") === "on",
    catatan: teksOpsional(formData, "catatan"),
    status,
  };

  let siswaId = pendaftar.siswaId;
  await prisma.$transaction(async (tx) => {
    if (masukKuota && !siswaId) {
      // Pakai data siswa lama bila NISN sama sudah terdaftar di madrasah ini.
      const siswaLama = pendaftar.nisn
        ? await tx.siswa.findFirst({
            where: { madrasahId, nisn: pendaftar.nisn, deletedAt: null },
          })
        : null;
      const siswa =
        siswaLama ??
        (await tx.siswa.create({
          data: {
            madrasahId,
            nama: pendaftar.nama,
            nisn: pendaftar.nisn,
            tanggalLahir: pendaftar.tanggalLahir,
            jenisKelamin: pendaftar.jenisKelamin,
            alamat: pendaftar.alamat,
            telepon: pendaftar.teleponWali,
            noWhatsApp:
              pendaftar.noWhatsAppWali ??
              normalisasiNomorWhatsApp(pendaftar.teleponWali),
          },
        }));
      siswaId = siswa.id;
      const waliAda = await tx.waliMurid.findFirst({
        where: { madrasahId, siswaId: siswa.id, nama: pendaftar.namaWali },
      });
      if (!waliAda) {
        await tx.waliMurid.create({
          data: {
            madrasahId,
            siswaId: siswa.id,
            nama: pendaftar.namaWali,
            telepon: pendaftar.teleponWali,
            noWhatsApp:
              pendaftar.noWhatsAppWali ??
              normalisasiNomorWhatsApp(pendaftar.teleponWali),
            email: pendaftar.email,
            alamat: pendaftar.alamat,
          },
        });
      }
    }
    if (rombel && siswaId) {
      await tx.penempatanSiswa.upsert({
        where: {
          siswaId_tahunAjaranId: {
            siswaId,
            tahunAjaranId: pendaftar.gelombang.tahunAjaranId,
          },
        },
        update: { rombelId: rombel.id },
        create: {
          madrasahId,
          siswaId,
          rombelId: rombel.id,
          tahunAjaranId: pendaftar.gelombang.tahunAjaranId,
        },
      });
    }
    await tx.pendaftarPPDB.update({
      where: { id: pendaftar.id },
      data: { ...dataBerkas, siswaId },
    });
  });

  await catatAudit({
    madrasahId,
    userId: session.userId,
    aksi: "UBAH",
    entitas: "PendaftarPPDB",
    entitasId: pendaftar.id,
    detail: {
      nomorPendaftaran: pendaftar.nomorPendaftaran,
      statusDari: pendaftar.status,
      statusKe: status,
      siswaId,
      rombel: rombel?.nama ?? null,
    },
  });
  // Pendaftar baru diterima: beri tahu admin & tata usaha lain.
  if (masukKuota && !sudahTerhitung) {
    await notifikasiUntukRole({
      madrasahId,
      roles: ["ADMIN_MADRASAH", "TATA_USAHA"],
      kecualiUserId: session.userId,
      notifikasi: {
        judul: "Pendaftar PPDB diterima",
        isi: `${pendaftar.nama} (${pendaftar.nomorPendaftaran}) diterima di ${pendaftar.gelombang.nama} dan tercatat sebagai siswa${rombel ? ` rombel ${rombel.nama}` : ""}.`,
        tautan: `/ppdb/${pendaftar.id}`,
      },
    });
  }
  // Antrean WhatsApp PPDB diterima bila add-on WA aktif (best effort).
  if (masukKuota && !sudahTerhitung) {
    try {
      if (await whatsappAktif(prisma, madrasahId)) {
        await buatAntreanPpdbDiterima(prisma, {
          madrasahId,
          pendaftarId: pendaftar.id,
          dibuatOlehId: session.userId,
        });
      }
    } catch {
      // Abaikan: status PPDB sudah tersimpan.
    }
  }
  revalidatePath("/ppdb");
  selesai(
    path,
    masukKuota && siswaId
      ? `Pendaftar ${pendaftar.nama} diperbarui dan tercatat sebagai siswa.`
      : `Pendaftar ${pendaftar.nama} diperbarui.`,
  );
}
