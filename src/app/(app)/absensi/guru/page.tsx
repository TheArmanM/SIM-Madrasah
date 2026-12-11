import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { simpanAbsensiGuru } from "@/app/actions/kegiatan";
import {
  formatTanggal,
  menitKeInputJam,
  parseTanggal,
  STATUS_ABSENSI_LABEL,
  STATUS_ABSENSI_LIST,
  tanggalHariIni,
} from "@/lib/kegiatan";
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

export default async function AbsensiGuruPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string; tanggal?: string }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "TATA_USAHA",
    "GURU",
  ]);
  const params = await searchParams;
  const bisaTulis =
    session.role === "ADMIN_MADRASAH" || session.role === "TATA_USAHA";
  const madrasahId = session.madrasahId;
  const tanggalStr = params.tanggal ?? tanggalHariIni();
  const tanggal = parseTanggal(tanggalStr) ?? parseTanggal(tanggalHariIni())!;

  const [guruList, tersimpan] = await Promise.all([
    prisma.guru.findMany({
      where: { madrasahId, deletedAt: null, isAktif: true },
      orderBy: { nama: "asc" },
    }),
    prisma.absensiGuru.findMany({ where: { madrasahId, tanggal } }),
  ]);
  const petaAbsensi = new Map(tersimpan.map((a) => [a.guruId, a]));
  const rekap = STATUS_ABSENSI_LIST.map((status) => ({
    status,
    jumlah: tersimpan.filter((a) => a.status === status).length,
  }));

  return (
    <>
      <PageTitle title="Absensi Guru" description={formatTanggal(tanggal)} />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />

      <form method="get" className="mb-6 flex flex-col gap-3 sm:max-w-md sm:flex-row sm:items-end">
        <div className="w-full min-w-0 flex-1">
          <Field label="Tanggal">
            <input name="tanggal" type="date" defaultValue={tanggalStr} className={inputClass} />
          </Field>
        </div>
        <button type="submit" className={buttonClass}>
          Tampilkan
        </button>
      </form>

      <div className="mb-6 flex flex-wrap gap-3">
        {rekap.map((r) => (
          <span
            key={r.status}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-700"
          >
            {STATUS_ABSENSI_LABEL[r.status]}: <strong>{r.jumlah}</strong>
          </span>
        ))}
        <span className="px-1 py-1 text-sm text-slate-500">
          {tersimpan.length === 0
            ? "Belum disimpan untuk tanggal ini."
            : `Tersimpan ${tersimpan.length} dari ${guruList.length} guru.`}
        </span>
      </div>

      <Card>
        <form action={simpanAbsensiGuru}>
          <input type="hidden" name="tanggal" value={tanggalStr} />
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Nama Guru</th>
                <th className={thClass}>Status</th>
                <th className={thClass}>Jam Masuk</th>
                <th className={thClass}>Jam Pulang</th>
                <th className={thClass}>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {guruList.length === 0 ? (
                <EmptyRow colSpan={5} text="Belum ada guru aktif." />
              ) : (
                guruList.map((g) => {
                  const absensi = petaAbsensi.get(g.id);
                  return (
                    <tr key={g.id}>
                      <td className={tdClass}>{g.nama}</td>
                      <td className={tdClass}>
                        <select
                          name={`status_${g.id}`}
                          defaultValue={absensi?.status ?? "HADIR"}
                          disabled={!bisaTulis}
                          className={inputClass}
                        >
                          {STATUS_ABSENSI_LIST.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_ABSENSI_LABEL[s]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className={tdClass}>
                        <input
                          name={`jamMasuk_${g.id}`}
                          type="time"
                          defaultValue={
                            absensi?.jamMasukMenit != null
                              ? menitKeInputJam(absensi.jamMasukMenit)
                              : ""
                          }
                          disabled={!bisaTulis}
                          className={inputClass}
                        />
                      </td>
                      <td className={tdClass}>
                        <input
                          name={`jamPulang_${g.id}`}
                          type="time"
                          defaultValue={
                            absensi?.jamPulangMenit != null
                              ? menitKeInputJam(absensi.jamPulangMenit)
                              : ""
                          }
                          disabled={!bisaTulis}
                          className={inputClass}
                        />
                      </td>
                      <td className={tdClass}>
                        <input
                          name={`keterangan_${g.id}`}
                          defaultValue={absensi?.keterangan ?? ""}
                          disabled={!bisaTulis}
                          className={inputClass}
                          placeholder="Opsional"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
          {bisaTulis && guruList.length > 0 ? (
            <button type="submit" className={`${buttonClass} mt-4`}>
              Simpan Absensi
            </button>
          ) : null}
        </form>
      </Card>
    </>
  );
}
