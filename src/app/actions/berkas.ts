"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { KategoriBerkas } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { catatAudit } from "@/lib/audit";
import {
  KATEGORI_BERKAS_LABEL,
  KATEGORI_BERKAS_LIST,
  ROLE_TULIS_BERKAS,
  pathKembaliAman,
} from "@/lib/berkas";
import { penyimpananBerkas } from "@/lib/storage-berkas";

function gagal(path: string, pesan: string): never {
  const pemisah = path.includes("?") ? "&" : "?";
  redirect(`${path}${pemisah}error=${encodeURIComponent(pesan)}`);
}
function selesai(path: string, pesan: string): never {
  revalidatePath(path.split("?")[0]);
  const pemisah = path.includes("?") ? "&" : "?";
  redirect(`${path}${pemisah}sukses=${encodeURIComponent(pesan)}`);
}
function teks(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}
function teksOpsional(fd: FormData, k: string): string | null {
  const v = teks(fd, k);
  return v === "" ? null : v;
}

/**
 * Unggah berkas/foto. Entitlement UPLOAD_BERKAS dan role tulis
 * ditegakkan di server; operator bantuan tidak boleh mengunggah.
 * Field form: berkas (file), kategori, keterangan, relasi opsional
 * (pendaftarPPDBId/siswaId/guruId/suratId), kembaliKe (daftar putih),
 * tandaiBerkasPPDB opsional (KK/AKTA/IJAZAH/FOTO) untuk checklist PPDB.
 */
export async function unggahBerkas(formData: FormData): Promise<void> {
  const kembaliKe = pathKembaliAman(teks(formData, "kembaliKe"));
  const session = await requireRole(ROLE_TULIS_BERKAS, {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "UPLOAD_BERKAS");

  const kategori = teks(formData, "kategori") as KategoriBerkas;
  if (!KATEGORI_BERKAS_LIST.includes(kategori) || kategori === "BUKTI_BAYAR") {
    gagal(kembaliKe, "Kategori berkas tidak valid.");
  }
  const file = formData.get("berkas");
  if (!(file instanceof File) || file.size === 0) {
    gagal(kembaliKe, "Pilih berkas yang akan diunggah.");
  }

  const hasil = await penyimpananBerkas.simpan({
    madrasahId: session.madrasahId,
    diunggahOlehId: session.userId,
    kategori,
    file: file as File,
    keterangan: teksOpsional(formData, "keterangan"),
    relasi: {
      pendaftarPPDBId: teksOpsional(formData, "pendaftarPPDBId"),
      siswaId: teksOpsional(formData, "siswaId"),
      guruId: teksOpsional(formData, "guruId"),
      suratId: teksOpsional(formData, "suratId"),
    },
  });
  if (!hasil.ok) gagal(kembaliKe, hasil.pesan);

  // Checklist berkas PPDB otomatis tercentang sesuai jenis yang dipilih.
  const tandai = teks(formData, "tandaiBerkasPPDB");
  const pendaftarId = teksOpsional(formData, "pendaftarPPDBId");
  const kolomTandai: Record<string, string> = {
    KK: "berkasKk",
    AKTA: "berkasAkta",
    IJAZAH: "berkasIjazah",
    FOTO: "berkasFoto",
  };
  if (kategori === "PPDB" && pendaftarId && kolomTandai[tandai]) {
    await prisma.pendaftarPPDB.updateMany({
      where: { id: pendaftarId, madrasahId: session.madrasahId },
      data: { [kolomTandai[tandai]]: true },
    });
  }

  selesai(
    kembaliKe,
    `${KATEGORI_BERKAS_LABEL[kategori]} "${hasil.berkas.namaAman}" berhasil diunggah.`,
  );
}

/**
 * Hapus berkas: metadata soft-delete, isi biner dihapus permanen agar
 * kuota kembali, rujukan logo/hero/galeri landing dilepas.
 */
export async function hapusBerkas(formData: FormData): Promise<void> {
  const kembaliKe = pathKembaliAman(teks(formData, "kembaliKe"));
  const session = await requireRole(ROLE_TULIS_BERKAS, {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "UPLOAD_BERKAS");
  const berkasId = teks(formData, "berkasId");
  if (teks(formData, "konfirmasi") !== "on") {
    gagal(kembaliKe, "Centang konfirmasi penghapusan berkas.");
  }

  const berkas = await prisma.berkas.findFirst({
    where: { id: berkasId, madrasahId: session.madrasahId, deletedAt: null },
    select: { id: true, namaAman: true, kategori: true },
  });
  if (!berkas) gagal(kembaliKe, "Berkas tidak ditemukan di madrasah ini.");

  await prisma.$transaction(async (tx) => {
    await tx.landingMadrasah.updateMany({
      where: { madrasahId: session.madrasahId, logoBerkasId: berkas.id },
      data: { logoBerkasId: null },
    });
    await tx.landingMadrasah.updateMany({
      where: { madrasahId: session.madrasahId, heroBerkasId: berkas.id },
      data: { heroBerkasId: null },
    });
    await tx.landingGaleri.deleteMany({ where: { berkasId: berkas.id } });
    await tx.berkasIsi.deleteMany({ where: { berkasId: berkas.id } });
    await tx.berkas.update({
      where: { id: berkas.id },
      data: { deletedAt: new Date(), visibilitas: "PRIVAT" },
    });
  });
  await catatAudit({
    madrasahId: session.madrasahId,
    userId: session.userId,
    aksi: "HAPUS_BERKAS",
    entitas: "Berkas",
    entitasId: berkas.id,
    detail: { kategori: berkas.kategori, namaAman: berkas.namaAman },
  });
  selesai(kembaliKe, `Berkas "${berkas.namaAman}" dihapus.`);
}
