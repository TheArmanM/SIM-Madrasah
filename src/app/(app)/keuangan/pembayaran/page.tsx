import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { formatTanggal } from "@/lib/kegiatan";
import {
  formatRupiah,
  METODE_LABEL,
  ROLE_LIHAT_KEUANGAN,
} from "@/lib/keuangan";
import { KeuanganNav } from "@/components/keuangan-nav";
import {
  Card,
  EmptyRow,
  ErrorBanner,
  PageTitle,
  SuccessBanner,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

export default async function PembayaranPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole(ROLE_LIHAT_KEUANGAN);
  const params = await searchParams;

  const pembayaranList = await prisma.pembayaran.findMany({
    where: { madrasahId: session.madrasahId },
    orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
    take: 200,
    include: {
      tagihan: {
        select: {
          id: true,
          periodeLabel: true,
          siswa: { select: { nama: true } },
          jenisTagihan: { select: { nama: true } },
        },
      },
      dicatatOleh: { select: { nama: true } },
    },
  });

  return (
    <div>
      <PageTitle
        title="Pembayaran"
        description="Pembayaran tagihan siswa terbaru beserta kwitansinya."
      />
      <KeuanganNav />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />
      <Card>
        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>Tanggal</th>
              <th className={thClass}>Kwitansi</th>
              <th className={thClass}>Siswa</th>
              <th className={thClass}>Tagihan</th>
              <th className={thClass}>Metode</th>
              <th className={thClass}>Jumlah</th>
              <th className={thClass}>Petugas</th>
            </tr>
          </thead>
          <tbody>
            {pembayaranList.length === 0 ? (
              <EmptyRow colSpan={7} text="Belum ada pembayaran." />
            ) : (
              pembayaranList.map((p) => (
                <tr key={p.id} className={p.voidedAt ? "opacity-50" : ""}>
                  <td className={tdClass}>{formatTanggal(p.tanggal)}</td>
                  <td className={tdClass}>
                    <Link
                      href={`/keuangan/kwitansi/${p.id}`}
                      className="font-medium text-emerald-800 underline"
                    >
                      {p.nomorKwitansi}
                    </Link>
                    {p.voidedAt ? (
                      <span className="block text-xs text-red-700">
                        Dibatalkan
                      </span>
                    ) : null}
                  </td>
                  <td className={tdClass}>{p.tagihan.siswa.nama}</td>
                  <td className={tdClass}>
                    <Link
                      href={`/keuangan/tagihan/${p.tagihan.id}`}
                      className="text-emerald-800 underline"
                    >
                      {p.tagihan.jenisTagihan.nama}
                    </Link>
                    <span className="block text-xs text-slate-500">
                      {p.tagihan.periodeLabel}
                    </span>
                  </td>
                  <td className={tdClass}>{METODE_LABEL[p.metode]}</td>
                  <td className={tdClass}>{formatRupiah(p.jumlah)}</td>
                  <td className={tdClass}>{p.dicatatOleh.nama}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>
      </Card>
    </div>
  );
}
