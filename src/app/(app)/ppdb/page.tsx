import Link from "next/link";
import type { StatusPendaftarPPDB } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { buatGelombangPPDB, ubahGelombangPPDB } from "@/app/actions/ppdb";
import { formatTanggal, tanggalHariIni } from "@/lib/kegiatan";
import {
  STATUS_PENDAFTAR_LABEL,
  STATUS_PENDAFTAR_LIST,
  STATUS_PENGISI_KUOTA,
} from "@/lib/ppdb";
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

export default async function PpdbPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    sukses?: string;
    status?: string;
    gelombangId?: string;
  }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "TATA_USAHA",
  ]);
  const params = await searchParams;
  const bisaTulis = session.role !== "KEPALA_MADRASAH";
  const madrasahId = session.madrasahId;
  const statusFilter = STATUS_PENDAFTAR_LIST.includes(
    params.status as StatusPendaftarPPDB,
  )
    ? (params.status as StatusPendaftarPPDB)
    : undefined;

  const [madrasah, tahunAjaranList, jenjangList, gelombangList, perStatus] =
    await Promise.all([
      prisma.madrasah.findUnique({
        where: { id: madrasahId },
        select: { slug: true, nama: true },
      }),
      prisma.tahunAjaran.findMany({
        where: { madrasahId, deletedAt: null },
        orderBy: [{ isAktif: "desc" }, { nama: "desc" }],
      }),
      prisma.jenjang.findMany({
        where: { madrasahId, deletedAt: null, isAktif: true },
        orderBy: { urutan: "asc" },
      }),
      prisma.gelombangPPDB.findMany({
        where: { madrasahId },
        orderBy: { tanggalMulai: "desc" },
        include: {
          tahunAjaran: { select: { nama: true } },
          jenjang: { select: { kode: true, nama: true, isAktif: true } },
          pendaftar: { select: { status: true } },
        },
      }),
      prisma.pendaftarPPDB.groupBy({
        by: ["status"],
        where: { madrasahId },
        _count: { _all: true },
      }),
    ]);
  const jumlahPerStatus = new Map(perStatus.map((p) => [p.status, p._count._all]));
  const tahunAktif = tahunAjaranList.find((t) => t.isAktif);

  const pendaftarList = await prisma.pendaftarPPDB.findMany({
    where: {
      madrasahId,
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(params.gelombangId ? { gelombangId: params.gelombangId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { gelombang: { select: { nama: true } } },
  });

  return (
    <div>
      <PageTitle
        title="PPDB"
        description="Penerimaan peserta didik baru: gelombang, pendaftar, verifikasi berkas, dan penerimaan."
      />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-6">
        {STATUS_PENDAFTAR_LIST.map((s) => (
          <Card key={s}>
            <p className="text-xs font-medium text-slate-500">
              {STATUS_PENDAFTAR_LABEL[s]}
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-950 tabular-nums">
              {jumlahPerStatus.get(s) ?? 0}
            </p>
          </Card>
        ))}
      </div>

      {madrasah ? (
        <Card>
          <h2 className="mb-2 font-semibold text-emerald-950">
            Tautan Pendaftaran Publik
          </h2>
          <p className="text-sm text-slate-600">
            Bagikan tautan ini kepada calon wali murid. Pendaftar masuk
            otomatis ke daftar di bawah.
          </p>
          <Link
            href={`/ppdb/${madrasah.slug}`}
            className="mt-2 inline-block font-mono text-sm font-semibold text-emerald-800 underline"
          >
            /ppdb/{madrasah.slug}
          </Link>
        </Card>
      ) : null}

      <div className="mt-6 grid gap-4 sm:gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">Gelombang PPDB</h2>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Nama</th>
                  <th className={thClass}>Periode</th>
                  <th className={thClass}>Kuota Terisi</th>
                  <th className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody>
                {gelombangList.length === 0 ? (
                  <EmptyRow colSpan={4} text="Belum ada gelombang PPDB." />
                ) : (
                  gelombangList.map((g) => {
                    const terisi = g.pendaftar.filter((p) =>
                      STATUS_PENGISI_KUOTA.includes(p.status),
                    ).length;
                    return (
                      <tr key={g.id}>
                        <td className={tdClass}>
                          <span className="font-medium">{g.nama}</span>
                          <span className="block text-xs text-slate-500">
                            {g.tahunAjaran.nama}
                            {g.jenjang ? ` · ${g.jenjang.kode}${g.jenjang.isAktif ? "" : " (jenjang nonaktif)"}` : ` · Semua jenjang aktif${jenjangList.length ? ` (${jenjangList.map((j) => j.kode).join(", ")})` : ""}`}
                            {` · ${g.pendaftar.length} pendaftar`}
                          </span>
                        </td>
                        <td className={tdClass}>
                          {formatTanggal(g.tanggalMulai)} –{" "}
                          {formatTanggal(g.tanggalSelesai)}
                        </td>
                        <td className={`${tdClass} sel-aksi`}>
                          {terisi}/{g.kuota}
                          {bisaTulis ? (
                            <form
                              action={ubahGelombangPPDB}
                              className="mt-2 flex items-center gap-2"
                            >
                              <input type="hidden" name="gelombangId" value={g.id} />
                              <input
                                name="kuota"
                                type="number"
                                min={1}
                                required
                                defaultValue={g.kuota}
                                aria-label={`Kuota ${g.nama}`}
                                className="w-20 rounded-md border border-slate-300 px-2 py-1 text-sm"
                              />
                              <label className="flex items-center gap-1 text-xs text-slate-600">
                                <input
                                  name="isAktif"
                                  type="checkbox"
                                  defaultChecked={g.isAktif}
                                />
                                Aktif
                              </label>
                              <button
                                type="submit"
                                className="inline-flex min-h-11 items-center justify-center rounded-md bg-emerald-800 px-3 py-2 text-xs font-semibold text-white sm:min-h-0 sm:px-2 sm:py-1"
                              >
                                Simpan
                              </button>
                            </form>
                          ) : null}
                        </td>
                        <td className={tdClass}>{g.isAktif ? "Aktif" : "Nonaktif"}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {bisaTulis ? (
            <form action={buatGelombangPPDB} className="mt-6 space-y-4">
              <h3 className="font-semibold text-emerald-950">Buat Gelombang</h3>
              <Field label="Nama Gelombang">
                <input name="nama" required className={inputClass} placeholder="Gelombang 1" />
              </Field>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Tahun Ajaran">
                  <select
                    name="tahunAjaranId"
                    required
                    className={inputClass}
                    defaultValue={tahunAktif?.id ?? ""}
                  >
                    <option value="">— Pilih tahun ajaran —</option>
                    {tahunAjaranList.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nama}
                        {t.isAktif ? " (aktif)" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Jenjang (opsional)">
                  <select name="jenjangId" className={inputClass} defaultValue="">
                    <option value="">— Semua jenjang aktif —</option>
                    {jenjangList.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.kode} — {j.nama}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Tanggal Mulai">
                  <input
                    name="tanggalMulai"
                    type="date"
                    required
                    className={inputClass}
                    defaultValue={tanggalHariIni()}
                  />
                </Field>
                <Field label="Tanggal Selesai">
                  <input name="tanggalSelesai" type="date" required className={inputClass} />
                </Field>
                <Field label="Kuota">
                  <input name="kuota" type="number" min={1} required className={inputClass} />
                </Field>
                <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
                  <input name="isAktif" type="checkbox" defaultChecked />
                  Gelombang aktif (tampil di halaman publik)
                </label>
              </div>
              <button type="submit" className={buttonClass}>
                Buat Gelombang
              </button>
            </form>
          ) : null}
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">Pendaftar</h2>
          <form method="get" className="mb-4 grid gap-3 md:grid-cols-3">
            <Field label="Status">
              <select name="status" className={inputClass} defaultValue={statusFilter ?? ""}>
                <option value="">— Semua status —</option>
                {STATUS_PENDAFTAR_LIST.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_PENDAFTAR_LABEL[s]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Gelombang">
              <select
                name="gelombangId"
                className={inputClass}
                defaultValue={params.gelombangId ?? ""}
              >
                <option value="">— Semua gelombang —</option>
                {gelombangList.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama}
                  </option>
                ))}
              </select>
            </Field>
            <button type="submit" className={`${buttonClass} self-end`}>
              Saring
            </button>
          </form>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Nomor</th>
                  <th className={thClass}>Nama</th>
                  <th className={thClass}>Gelombang</th>
                  <th className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody>
                {pendaftarList.length === 0 ? (
                  <EmptyRow colSpan={4} text="Belum ada pendaftar." />
                ) : (
                  pendaftarList.map((p) => (
                    <tr key={p.id}>
                      <td className={tdClass}>
                        <Link
                          href={`/ppdb/${p.id}`}
                          className="font-mono font-semibold text-emerald-800 underline"
                        >
                          {p.nomorPendaftaran}
                        </Link>
                      </td>
                      <td className={tdClass}>
                        {p.nama}
                        <span className="block text-xs text-slate-500">
                          Wali: {p.namaWali} · {p.teleponWali}
                        </span>
                      </td>
                      <td className={tdClass}>{p.gelombang.nama}</td>
                      <td className={tdClass}>{STATUS_PENDAFTAR_LABEL[p.status]}</td>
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
