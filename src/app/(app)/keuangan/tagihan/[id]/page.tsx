import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { batalkanPembayaran, bayarTagihan } from "@/app/actions/keuangan";
import { formatTanggal, tanggalHariIni } from "@/lib/kegiatan";
import {
  formatRupiah,
  METODE_LABEL,
  METODE_LIST,
  ROLE_LIHAT_KEUANGAN,
  ROLE_TULIS_KEUANGAN,
  sisaTagihan,
  STATUS_TAGIHAN_LABEL,
  totalTerbayar,
} from "@/lib/keuangan";
import { KeuanganNav } from "@/components/keuangan-nav";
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

export default async function DetailTagihanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole(ROLE_LIHAT_KEUANGAN);
  const { id } = await params;
  const query = await searchParams;
  const bisaTulis = ROLE_TULIS_KEUANGAN.includes(session.role);

  const tagihan = await prisma.tagihan.findFirst({
    where: { id, madrasahId: session.madrasahId },
    include: {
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
      tahunAjaran: { select: { nama: true } },
      pembayaran: {
        orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
        include: { dicatatOleh: { select: { nama: true } } },
      },
    },
  });
  if (!tagihan) notFound();

  const terbayar = totalTerbayar(tagihan.pembayaran);
  const sisa = sisaTagihan(tagihan);

  return (
    <div>
      <PageTitle
        title={`${tagihan.jenisTagihan.nama} — ${tagihan.siswa.nama}`}
        description={`${tagihan.periodeLabel} · Tahun ajaran ${tagihan.tahunAjaran.nama} · Rombel ${tagihan.siswa.penempatanSiswa[0]?.rombel.nama ?? "-"}`}
      />
      <KeuanganNav />
      <ErrorBanner message={query.error} />
      <SuccessBanner message={query.sukses} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {[
          { label: "Nominal", nilai: formatRupiah(tagihan.nominal) },
          { label: "Diskon", nilai: formatRupiah(tagihan.diskon) },
          { label: "Terbayar", nilai: formatRupiah(terbayar) },
          { label: "Sisa", nilai: formatRupiah(sisa) },
          { label: "Status", nilai: STATUS_TAGIHAN_LABEL[tagihan.status] },
        ].map((r) => (
          <Card key={r.label}>
            <p className="text-sm text-slate-500">{r.label}</p>
            <p className="mt-1 text-lg font-bold text-emerald-950">{r.nilai}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <h2 className="mb-3 font-semibold text-emerald-950">
              Riwayat Pembayaran
            </h2>
            <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Tanggal</th>
                  <th className={thClass}>Kwitansi</th>
                  <th className={thClass}>Metode</th>
                  <th className={thClass}>Jumlah</th>
                  <th className={thClass}>Petugas</th>
                  <th className={thClass}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {tagihan.pembayaran.length === 0 ? (
                  <EmptyRow colSpan={6} text="Belum ada pembayaran." />
                ) : (
                  tagihan.pembayaran.map((p) => (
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
                            Dibatalkan: {p.voidReason}
                          </span>
                        ) : null}
                      </td>
                      <td className={tdClass}>{METODE_LABEL[p.metode]}</td>
                      <td className={tdClass}>{formatRupiah(p.jumlah)}</td>
                      <td className={tdClass}>{p.dicatatOleh.nama}</td>
                      <td className={tdClass}>
                        {bisaTulis && !p.voidedAt ? (
                          <form
                            action={batalkanPembayaran}
                            className="flex gap-2"
                          >
                            <input
                              type="hidden"
                              name="pembayaranId"
                              value={p.id}
                            />
                            <input
                              name="alasan"
                              required
                              placeholder="Alasan batal"
                              className={inputClass}
                            />
                            <button
                              type="submit"
                              className="shrink-0 rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                            >
                              Batalkan
                            </button>
                          </form>
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
          </Card>
        </div>

        {bisaTulis && sisa > 0 && tagihan.status !== "BATAL" ? (
          <Card>
            <h2 className="mb-3 font-semibold text-emerald-950">
              Catat Pembayaran
            </h2>
            <form action={bayarTagihan} className="space-y-4">
              <input type="hidden" name="tagihanId" value={tagihan.id} />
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
                  max={sisa}
                  step={1}
                  required
                  defaultValue={sisa}
                  className={inputClass}
                />
              </Field>
              <Field label="Metode">
                <select name="metode" className={inputClass} defaultValue="TUNAI">
                  {METODE_LIST.map((m) => (
                    <option key={m} value={m}>
                      {METODE_LABEL[m]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Keterangan (opsional)">
                <input name="keterangan" className={inputClass} />
              </Field>
              <button type="submit" className={buttonClass}>
                Simpan Pembayaran
              </button>
            </form>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
