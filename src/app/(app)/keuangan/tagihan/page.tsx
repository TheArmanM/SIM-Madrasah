import Link from "next/link";
import type { StatusTagihan } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { buatTagihanMassal } from "@/app/actions/keuangan";
import { formatTanggal, tanggalHariIni } from "@/lib/kegiatan";
import {
  formatRupiah,
  ROLE_LIHAT_KEUANGAN,
  ROLE_TULIS_KEUANGAN,
  sisaTagihan,
  STATUS_TAGIHAN_LABEL,
  STATUS_TAGIHAN_LIST,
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

export default async function TagihanPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    sukses?: string;
    status?: string;
    rombelId?: string;
    periode?: string;
  }>;
}) {
  const session = await requireRole(ROLE_LIHAT_KEUANGAN);
  const params = await searchParams;
  const bisaTulis = ROLE_TULIS_KEUANGAN.includes(session.role);
  const madrasahId = session.madrasahId;
  const statusFilter = STATUS_TAGIHAN_LIST.includes(
    params.status as StatusTagihan,
  )
    ? (params.status as StatusTagihan)
    : undefined;

  const [rombelList, jenisList, periodeRows] = await Promise.all([
    prisma.rombel.findMany({
      where: { madrasahId, deletedAt: null, tingkat: { jenjang: { isAktif: true, deletedAt: null } } },
      orderBy: { nama: "asc" },
      include: { tahunAjaran: { select: { nama: true, isAktif: true } } },
    }),
    prisma.jenisTagihan.findMany({
      where: { madrasahId, deletedAt: null, isAktif: true },
      orderBy: { nama: "asc" },
    }),
    prisma.tagihan.findMany({
      where: { madrasahId },
      distinct: ["periodeLabel"],
      select: { periodeLabel: true },
      orderBy: { periodeLabel: "desc" },
    }),
  ]);

  const tagihanList = await prisma.tagihan.findMany({
    where: {
      madrasahId,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(params.periode ? { periodeLabel: params.periode } : {}),
      ...(params.rombelId
        ? {
            siswa: {
              penempatanSiswa: { some: { rombelId: params.rombelId } },
            },
          }
        : {}),
    },
    orderBy: [{ createdAt: "desc" }],
    take: 300,
    include: {
      siswa: {
        select: {
          nama: true,
          penempatanSiswa: {
            select: { rombel: { select: { nama: true } } },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      },
      jenisTagihan: { select: { nama: true } },
      pembayaran: { select: { jumlah: true, voidedAt: true } },
    },
  });

  const periodeDefault = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    month: "long",
    year: "numeric",
  }).format(new Date(`${tanggalHariIni()}T00:00:00Z`));

  return (
    <div>
      <PageTitle
        title="Tagihan Siswa"
        description="Buat tagihan massal per rombel dan pantau tunggakan."
      />
      <KeuanganNav />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />
      <p className="mb-4">
        <a href="/api/ekspor/tagihan" className="rounded-lg border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
          Unduh CSV Tagihan
        </a>
      </p>

      {bisaTulis ? (
        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">
            Buat Tagihan Massal per Rombel
          </h2>
          {rombelList.length === 0 || jenisList.length === 0 ? (
            <p className="text-sm text-slate-600">
              Siapkan dulu rombel dan jenis tagihan aktif sebelum membuat
              tagihan massal.
            </p>
          ) : (
            <form
              action={buatTagihanMassal}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              <Field label="Rombel">
                <select name="rombelId" required className={inputClass}>
                  {rombelList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nama} ({r.tahunAjaran.nama})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Jenis Tagihan">
                <select name="jenisTagihanId" required className={inputClass}>
                  {jenisList.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.nama} — {formatRupiah(j.nominalDefault)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Periode">
                <input
                  name="periodeLabel"
                  required
                  defaultValue={periodeDefault}
                  className={inputClass}
                />
              </Field>
              <Field label="Nominal per Siswa (kosong = default jenis)">
                <input
                  name="nominal"
                  type="number"
                  min={0}
                  step={1}
                  className={inputClass}
                />
              </Field>
              <Field label="Diskon per Siswa (Rp)">
                <input
                  name="diskon"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={0}
                  className={inputClass}
                />
              </Field>
              <Field label="Jatuh Tempo (opsional)">
                <input name="jatuhTempo" type="date" className={inputClass} />
              </Field>
              <div className="flex items-end">
                <button type="submit" className={buttonClass}>
                  Buat Tagihan
                </button>
              </div>
            </form>
          )}
        </Card>
      ) : null}

      <div className="mt-6">
        <Card>
          <form className="mb-4 grid gap-4 sm:grid-cols-4">
            <Field label="Status">
              <select
                name="status"
                defaultValue={statusFilter ?? ""}
                className={inputClass}
              >
                <option value="">— Semua status —</option>
                {STATUS_TAGIHAN_LIST.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_TAGIHAN_LABEL[s]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Rombel">
              <select
                name="rombelId"
                defaultValue={params.rombelId ?? ""}
                className={inputClass}
              >
                <option value="">— Semua rombel —</option>
                {rombelList.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nama}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Periode">
              <select
                name="periode"
                defaultValue={params.periode ?? ""}
                className={inputClass}
              >
                <option value="">— Semua periode —</option>
                {periodeRows.map((p) => (
                  <option key={p.periodeLabel} value={p.periodeLabel}>
                    {p.periodeLabel}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex items-end">
              <button type="submit" className={buttonClass}>
                Terapkan Filter
              </button>
            </div>
          </form>

          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Siswa</th>
                <th className={thClass}>Tagihan</th>
                <th className={thClass}>Nominal</th>
                <th className={thClass}>Diskon</th>
                <th className={thClass}>Terbayar</th>
                <th className={thClass}>Sisa</th>
                <th className={thClass}>Jatuh Tempo</th>
                <th className={thClass}>Status</th>
              </tr>
            </thead>
            <tbody>
              {tagihanList.length === 0 ? (
                <EmptyRow colSpan={8} text="Belum ada tagihan." />
              ) : (
                tagihanList.map((t) => (
                  <tr key={t.id}>
                    <td className={tdClass}>
                      <Link
                        href={`/keuangan/tagihan/${t.id}`}
                        className="font-medium text-emerald-800 underline"
                      >
                        {t.siswa.nama}
                      </Link>
                      <span className="block text-xs text-slate-500">
                        {t.siswa.penempatanSiswa[0]?.rombel.nama ?? "-"}
                      </span>
                    </td>
                    <td className={tdClass}>
                      {t.jenisTagihan.nama}
                      <span className="block text-xs text-slate-500">
                        {t.periodeLabel}
                      </span>
                    </td>
                    <td className={tdClass}>{formatRupiah(t.nominal)}</td>
                    <td className={tdClass}>{formatRupiah(t.diskon)}</td>
                    <td className={tdClass}>
                      {formatRupiah(totalTerbayar(t.pembayaran))}
                    </td>
                    <td className={tdClass}>
                      {formatRupiah(sisaTagihan(t))}
                    </td>
                    <td className={tdClass}>
                      {t.jatuhTempo ? formatTanggal(t.jatuhTempo) : "-"}
                    </td>
                    <td className={tdClass}>
                      {STATUS_TAGIHAN_LABEL[t.status]}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
