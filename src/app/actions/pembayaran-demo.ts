"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { MetodePengajuanPembayaran } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import {
  METODE_PENGAJUAN_LIST,
  ROLE_TINJAU_PEMBAYARAN,
} from "@/lib/pembayaran-demo";
import {
  GalatPengajuan,
  ajukanPembayaran,
  setujuiPengajuan,
  tolakPengajuan,
} from "@/lib/pengajuan-pembayaran";

// Aksi Payment SPP DEMO/manual. Bukan gateway: wali/siswa mengajukan,
// Bendahara/Admin/Kepala menyetujui/menolak. Operator bantuan tidak
// dapat menyetujui/menolak (larangBantuan) maupun mengajukan.

const PATH_TINJAU = "/keuangan/pembayaran-demo";
const PATH_PORTAL = "/portal";

function gagal(path: string, pesan: string): never {
  redirect(`${path}?error=${encodeURIComponent(pesan)}`);
}
function selesai(path: string, pesan: string): never {
  revalidatePath(path);
  revalidatePath(PATH_TINJAU);
  revalidatePath(PATH_PORTAL);
  revalidatePath("/keuangan");
  redirect(`${path}?sukses=${encodeURIComponent(pesan)}`);
}
function teks(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}

export async function ajukanPembayaranPortal(formData: FormData): Promise<void> {
  const session = await requireRole(["SISWA", "WALI_MURID"], {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "PAYMENT_GATEWAY_SPP");
  const tagihanId = teks(formData, "tagihanId");
  const nominalMentah = teks(formData, "nominal").replace(/[.\s]/g, "");
  const nominal = Number(nominalMentah);
  const metode = teks(formData, "metode") as MetodePengajuanPembayaran;
  if (!tagihanId) gagal(PATH_PORTAL, "Pilih tagihan yang akan dibayar.");
  if (!Number.isInteger(nominal) || nominal <= 0) {
    gagal(PATH_PORTAL, "Nominal pembayaran harus bilangan bulat rupiah, lebih dari 0.");
  }
  if (!METODE_PENGAJUAN_LIST.includes(metode)) {
    gagal(PATH_PORTAL, "Metode pembayaran tidak valid.");
  }
  const fileMentah = formData.get("bukti");
  const fileBukti =
    fileMentah instanceof File && fileMentah.size > 0 ? fileMentah : null;
  try {
    const pengajuan = await ajukanPembayaran({
      madrasahId: session.madrasahId,
      pengajuUserId: session.userId,
      role: session.role,
      tagihanId,
      nominal,
      metode,
      catatan: teks(formData, "catatan") || null,
      fileBukti,
    });
    selesai(
      PATH_PORTAL,
      pengajuan.kodeDemo
        ? `Pengajuan pembayaran terkirim dan menunggu persetujuan bendahara. Kode simulasi Anda: ${pengajuan.kodeDemo} (DEMO, bukan kode bayar nyata).`
        : "Pengajuan pembayaran terkirim dan menunggu persetujuan bendahara.",
    );
  } catch (e) {
    if (e instanceof GalatPengajuan) gagal(PATH_PORTAL, e.message);
    throw e;
  }
}

export async function setujuiPengajuanPembayaran(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TINJAU_PEMBAYARAN, {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "PAYMENT_GATEWAY_SPP");
  const pengajuanId = teks(formData, "pengajuanId");
  if (!pengajuanId) gagal(PATH_TINJAU, "Pengajuan tidak valid.");
  try {
    const hasil = await setujuiPengajuan({
      madrasahId: session.madrasahId,
      pengajuanId,
      peninjauId: session.userId,
    });
    selesai(
      PATH_TINJAU,
      `Pengajuan disetujui. Kwitansi ${hasil.nomorKwitansi} terbit, kas dan status tagihan diperbarui${hasil.antreanWhatsApp > 0 ? ", antrean WhatsApp pembayaran diterima dibuat" : ""}.`,
    );
  } catch (e) {
    if (e instanceof GalatPengajuan) gagal(PATH_TINJAU, e.message);
    throw e;
  }
}

export async function tolakPengajuanPembayaran(formData: FormData): Promise<void> {
  const session = await requireRole(ROLE_TINJAU_PEMBAYARAN, {
    larangBantuan: true,
  });
  await requireFitur(session.madrasahId, "PAYMENT_GATEWAY_SPP");
  const pengajuanId = teks(formData, "pengajuanId");
  const alasan = teks(formData, "alasanTolak");
  if (!pengajuanId) gagal(PATH_TINJAU, "Pengajuan tidak valid.");
  if (!alasan) gagal(PATH_TINJAU, "Alasan penolakan wajib diisi agar wali dapat mengajukan ulang dengan benar.");
  try {
    await tolakPengajuan({
      madrasahId: session.madrasahId,
      pengajuanId,
      peninjauId: session.userId,
      alasan,
    });
    selesai(PATH_TINJAU, "Pengajuan ditolak dengan alasan; wali melihat alasan ini di portal dan dapat mengajukan ulang.");
  } catch (e) {
    if (e instanceof GalatPengajuan) gagal(PATH_TINJAU, e.message);
    throw e;
  }
}
