import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { formatTanggal } from "@/lib/kegiatan";
import {
  formatRupiah,
  METODE_LABEL,
  ROLE_LIHAT_KEUANGAN,
  terbilangRupiah,
} from "@/lib/keuangan";
import { PrintButton } from "@/components/print-button";
import { Card, PageTitle } from "@/components/ui";

export default async function KwitansiPage({
  params,
}: {
  params: Promise<{ pembayaranId: string }>;
}) {
  const session = await requireRole(ROLE_LIHAT_KEUANGAN);
  const { pembayaranId } = await params;

  const pembayaran = await prisma.pembayaran.findFirst({
    where: { id: pembayaranId, madrasahId: session.madrasahId },
    include: {
      madrasah: { select: { nama: true, alamat: true, telepon: true } },
      tagihan: {
        select: {
          periodeLabel: true,
          siswa: {
            select: {
              nama: true,
              nis: true,
              penempatanSiswa: {
                select: { rombel: { select: { nama: true } } },
                orderBy: { createdAt: "desc" },
                take: 1,
              },
            },
          },
          jenisTagihan: { select: { nama: true } },
        },
      },
      dicatatOleh: { select: { nama: true } },
    },
  });
  if (!pembayaran) notFound();

  const baris: [string, string][] = [
    ["Nomor Kwitansi", pembayaran.nomorKwitansi],
    ["Tanggal", formatTanggal(pembayaran.tanggal)],
    [
      "Diterima dari",
      `${pembayaran.tagihan.siswa.nama}${pembayaran.tagihan.siswa.nis ? ` (NIS ${pembayaran.tagihan.siswa.nis})` : ""}`,
    ],
    [
      "Rombel",
      pembayaran.tagihan.siswa.penempatanSiswa[0]?.rombel.nama ?? "-",
    ],
    [
      "Untuk pembayaran",
      `${pembayaran.tagihan.jenisTagihan.nama} — ${pembayaran.tagihan.periodeLabel}`,
    ],
    ["Metode", METODE_LABEL[pembayaran.metode]],
    ["Jumlah", formatRupiah(pembayaran.jumlah)],
    ["Terbilang", terbilangRupiah(pembayaran.jumlah)],
  ];
  if (pembayaran.keterangan) baris.push(["Keterangan", pembayaran.keterangan]);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="print:hidden">
        <PageTitle title="Kwitansi Pembayaran" />
      </div>
      <Card>
        <div className="border-b border-slate-200 pb-4 text-center">
          <h1 className="text-xl font-bold text-emerald-950">
            {pembayaran.madrasah.nama}
          </h1>
          {pembayaran.madrasah.alamat ? (
            <p className="text-sm text-slate-600">
              {pembayaran.madrasah.alamat}
              {pembayaran.madrasah.telepon
                ? ` · ${pembayaran.madrasah.telepon}`
                : ""}
            </p>
          ) : null}
          <p className="mt-2 font-semibold tracking-wide">KWITANSI PEMBAYARAN</p>
          {pembayaran.voidedAt ? (
            <p className="mt-1 font-bold text-red-700">
              DIBATALKAN — {pembayaran.voidReason}
            </p>
          ) : null}
        </div>
        <dl className="space-y-2 py-4 text-sm">
          {baris.map(([label, nilai]) => (
            <div key={label} className="grid grid-cols-[6.5rem_1fr] gap-3 sm:grid-cols-3 sm:gap-4">
              <dt className="text-slate-500">{label}</dt>
              <dd className="font-medium break-words text-slate-900 sm:col-span-2">{nilai}</dd>
            </div>
          ))}
        </dl>
        <div className="flex justify-end pt-6 text-sm">
          <div className="text-center">
            <p>Petugas,</p>
            <p className="mt-14 font-semibold underline">
              {pembayaran.dicatatOleh.nama}
            </p>
          </div>
        </div>
      </Card>
      <div className="mt-4">
        <PrintButton label="Cetak Kwitansi" />
      </div>
    </div>
  );
}
