import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { tanggalHariIni } from "@/lib/kegiatan";
import {
  formatRupiah,
  ROLE_LIHAT_KEUANGAN,
  sisaTagihan,
  STATUS_TAGIHAN_LABEL,
  totalTerbayar,
} from "@/lib/keuangan";
import { KeuanganNav } from "@/components/keuangan-nav";
import {
  Card,
  EmptyRow,
  PageTitle,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

export default async function KeuanganPage() {
  const session = await requireRole(ROLE_LIHAT_KEUANGAN);
  const madrasahId = session.madrasahId;

  const hariIni = tanggalHariIni();
  const awalBulan = new Date(`${hariIni.slice(0, 7)}-01T00:00:00Z`);
  const awalBulanDepan = new Date(awalBulan);
  awalBulanDepan.setUTCMonth(awalBulanDepan.getUTCMonth() + 1);

  const [tagihanList, kasBulanIni] = await Promise.all([
    prisma.tagihan.findMany({
      where: { madrasahId, status: { not: "BATAL" } },
      include: {
        siswa: { select: { nama: true } },
        jenisTagihan: { select: { nama: true } },
        pembayaran: { select: { jumlah: true, voidedAt: true } },
      },
      orderBy: [{ jatuhTempo: "asc" }, { createdAt: "asc" }],
    }),
    prisma.kasTransaksi.findMany({
      where: { madrasahId, tanggal: { gte: awalBulan, lt: awalBulanDepan } },
      select: { jenis: true, jumlah: true },
    }),
  ]);

  const totalTagihan = tagihanList.reduce(
    (t, x) => t + x.nominal - x.diskon,
    0,
  );
  const terbayar = tagihanList.reduce(
    (t, x) => t + totalTerbayar(x.pembayaran),
    0,
  );
  const tunggakan = totalTagihan - terbayar;
  const kasMasuk = kasBulanIni
    .filter((k) => k.jenis === "MASUK")
    .reduce((t, k) => t + k.jumlah, 0);
  const kasKeluar = kasBulanIni
    .filter((k) => k.jenis === "KELUAR")
    .reduce((t, k) => t + k.jumlah, 0);

  const tunggakanTeratas = tagihanList
    .map((t) => ({ ...t, sisa: sisaTagihan(t) }))
    .filter((t) => t.sisa > 0)
    .sort((a, b) => b.sisa - a.sisa)
    .slice(0, 10);

  const ringkasan = [
    { label: "Total Tagihan Aktif", nilai: totalTagihan },
    { label: "Sudah Terbayar", nilai: terbayar },
    { label: "Tunggakan", nilai: tunggakan },
    { label: "Kas Masuk Bulan Ini", nilai: kasMasuk },
    { label: "Kas Keluar Bulan Ini", nilai: kasKeluar },
    { label: "Saldo Kas Bulan Ini", nilai: kasMasuk - kasKeluar },
  ];

  return (
    <div>
      <PageTitle
        title="Keuangan"
        description="Tagihan SPP dan pembayaran siswa, serta kas madrasah."
      />
      <KeuanganNav />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {ringkasan.map((r) => (
          <Card key={r.label}>
            <p className="text-sm text-slate-500">{r.label}</p>
            <p className="mt-1 text-xl font-bold text-emerald-950">
              {formatRupiah(r.nilai)}
            </p>
          </Card>
        ))}
      </div>
      <Card>
        <h2 className="mb-3 font-semibold text-emerald-950">
          Tunggakan Terbesar
        </h2>
        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
          <thead>
            <tr>
              <th className={thClass}>Siswa</th>
              <th className={thClass}>Tagihan</th>
              <th className={thClass}>Periode</th>
              <th className={thClass}>Status</th>
              <th className={thClass}>Sisa</th>
            </tr>
          </thead>
          <tbody>
            {tunggakanTeratas.length === 0 ? (
              <EmptyRow colSpan={5} text="Tidak ada tunggakan. 🎉" />
            ) : (
              tunggakanTeratas.map((t) => (
                <tr key={t.id}>
                  <td className={tdClass}>
                    <Link
                      href={`/keuangan/tagihan/${t.id}`}
                      className="font-medium text-emerald-800 underline"
                    >
                      {t.siswa.nama}
                    </Link>
                  </td>
                  <td className={tdClass}>{t.jenisTagihan.nama}</td>
                  <td className={tdClass}>{t.periodeLabel}</td>
                  <td className={tdClass}>{STATUS_TAGIHAN_LABEL[t.status]}</td>
                  <td className={tdClass}>{formatRupiah(t.sisa)}</td>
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
