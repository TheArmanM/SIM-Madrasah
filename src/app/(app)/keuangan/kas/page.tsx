import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { buatKasManual } from "@/app/actions/keuangan";
import { formatTanggal, tanggalHariIni } from "@/lib/kegiatan";
import {
  formatRupiah,
  JENIS_KAS_LABEL,
  ROLE_LIHAT_KEUANGAN,
  ROLE_TULIS_KEUANGAN,
} from "@/lib/keuangan";
import { KeuanganNav } from "@/components/keuangan-nav";
import { temaSatuanTenant } from "@/lib/tema-server";
import {
  buttonClass,
  Card,
  EmptyRow,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  SuccessBanner,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

export default async function KasPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string; bulan?: string }>;
}) {
  const session = await requireRole(ROLE_LIHAT_KEUANGAN);
  const { satuan } = await temaSatuanTenant(session.madrasahId);
  const Satuan =
    satuan === "madrasah"
      ? "Madrasah"
      : satuan === "sekolah"
        ? "Sekolah"
        : "Sekolah/Madrasah";
  const params = await searchParams;
  const bisaTulis = ROLE_TULIS_KEUANGAN.includes(session.role);
  const bulan =
    params.bulan && /^\d{4}-\d{2}$/.test(params.bulan)
      ? params.bulan
      : tanggalHariIni().slice(0, 7);
  const awal = new Date(`${bulan}-01T00:00:00Z`);
  const akhir = new Date(awal);
  akhir.setUTCMonth(akhir.getUTCMonth() + 1);

  const transaksiList = await prisma.kasTransaksi.findMany({
    where: {
      madrasahId: session.madrasahId,
      tanggal: { gte: awal, lt: akhir },
    },
    orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
    take: 300,
  });
  const totalMasuk = transaksiList
    .filter((t) => t.jenis === "MASUK")
    .reduce((t, x) => t + x.jumlah, 0);
  const totalKeluar = transaksiList
    .filter((t) => t.jenis === "KELUAR")
    .reduce((t, x) => t + x.jumlah, 0);

  return (
    <div className="min-w-0">
      <PageTitle
        title={`Kas ${Satuan}`}
        description="Arus kas masuk dan keluar, termasuk pembayaran tagihan."
      />
      <KeuanganNav />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />

      <div className="mb-6 grid grid-cols-1 gap-3 min-[420px]:grid-cols-3 sm:gap-4">
        {[
          { label: "Total Masuk", nilai: totalMasuk },
          { label: "Total Keluar", nilai: totalKeluar },
          { label: "Saldo Periode", nilai: totalMasuk - totalKeluar },
        ].map((r) => (
          <Card key={r.label} className="min-w-0">
            <p className="text-sm text-slate-500">{r.label}</p>
            <p className="mt-1 break-words text-lg font-bold tabular-nums text-emerald-950 [overflow-wrap:anywhere] sm:text-xl">
              {formatRupiah(r.nilai)}
            </p>
          </Card>
        ))}
      </div>

      <div className="grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <Card>
            <form className="mb-4 flex min-w-0 flex-col gap-3 min-[420px]:flex-row min-[420px]:items-end sm:gap-4">
              <div className="min-w-0 flex-1">
                <Field label="Bulan">
                  <input
                    name="bulan"
                    type="month"
                    defaultValue={bulan}
                    className={`${inputClass} min-w-0`}
                  />
                </Field>
              </div>
              <button type="submit" className={buttonClass}>
                Terapkan
              </button>
            </form>
            {/* Mobile (<sm): kartu per transaksi, tanpa tabel lebar yang
                memaksa gulir horizontal di layar 390px. */}
            {transaksiList.length === 0 ? (
              <p className="rounded-2xl bg-emerald-50/60 px-4 py-6 text-center text-sm text-slate-500 sm:hidden">
                Belum ada transaksi kas pada bulan ini.
              </p>
            ) : (
              <ul className="min-w-0 space-y-3 sm:hidden">
                {transaksiList.map((t) => (
                  <li
                    key={t.id}
                    className="min-w-0 rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3"
                  >
                    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="min-w-0 break-words text-sm font-semibold text-slate-900 [overflow-wrap:anywhere]">
                        {t.kategori}
                      </p>
                      <p
                        className={`break-words text-sm font-bold tabular-nums [overflow-wrap:anywhere] ${t.jenis === "MASUK" ? "text-emerald-700" : "text-red-700"}`}
                      >
                        {t.jenis === "MASUK" ? "+" : "-"}
                        {formatRupiah(t.jumlah)}
                      </p>
                    </div>
                    <p className="mt-1 break-words text-xs text-slate-500 [overflow-wrap:anywhere]">
                      {formatTanggal(t.tanggal)} · {JENIS_KAS_LABEL[t.jenis]}
                      {t.keterangan ? ` · ${t.keterangan}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {/* sm+: tabel dengan gulir horizontal terkendali di dalam kartu. */}
            <div className="tabel-gulir hidden max-w-full overflow-x-auto sm:block">
              <table className={`${tableClass} min-w-0`}>
                <thead>
                  <tr>
                    <th className={thClass}>Tanggal</th>
                    <th className={thClass}>Jenis</th>
                    <th className={thClass}>Kategori</th>
                    <th className={thClass}>Keterangan</th>
                    <th className={thClass}>Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  {transaksiList.length === 0 ? (
                    <EmptyRow
                      colSpan={5}
                      text="Belum ada transaksi kas pada bulan ini."
                    />
                  ) : (
                    transaksiList.map((t) => (
                      <tr key={t.id}>
                        <td className={`${tdClass} whitespace-nowrap`}>
                          {formatTanggal(t.tanggal)}
                        </td>
                        <td className={tdClass}>{JENIS_KAS_LABEL[t.jenis]}</td>
                        <td className={`${tdClass} break-words [overflow-wrap:anywhere]`}>
                          {t.kategori}
                        </td>
                        <td className={`${tdClass} break-words [overflow-wrap:anywhere]`}>
                          {t.keterangan ?? "-"}
                        </td>
                        <td
                          className={`${tdClass} whitespace-nowrap font-medium tabular-nums ${t.jenis === "MASUK" ? "text-emerald-700" : "text-red-700"}`}
                        >
                          {t.jenis === "MASUK" ? "+" : "-"}
                          {formatRupiah(t.jumlah)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {bisaTulis ? (
          <Card className="min-w-0">
            <h2 className="mb-3 font-semibold text-emerald-950">
              Catat Transaksi Manual
            </h2>
            <form action={buatKasManual} className="space-y-4">
              <Field label="Jenis">
                <select name="jenis" className={inputClass} defaultValue="KELUAR">
                  <option value="MASUK">Masuk</option>
                  <option value="KELUAR">Keluar</option>
                </select>
              </Field>
              <Field label="Kategori (contoh Operasional, Donasi)">
                <input name="kategori" required className={inputClass} />
              </Field>
              <Field label="Tanggal">
                <input
                  name="tanggal"
                  type="date"
                  required
                  defaultValue={tanggalHariIni()}
                  className={inputClass}
                />
              </Field>
              <Field label="Jumlah (Rp)">
                <input
                  name="jumlah"
                  type="number"
                  min={1}
                  step={1}
                  required
                  className={inputClass}
                />
              </Field>
              <Field label="Keterangan (opsional)">
                <input name="keterangan" className={inputClass} />
              </Field>
              <button type="submit" className={buttonClass}>
                Simpan Transaksi
              </button>
            </form>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
