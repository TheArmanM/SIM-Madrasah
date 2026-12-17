import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { simpanAbsensiSiswa } from "@/app/actions/kegiatan";
import { ambilGuruScope, whereRombelScope } from "@/lib/guru-scope";
import { GuruScopeNotice } from "@/components/guru-scope-notice";
import {
  formatTanggal,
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

export default async function AbsensiSiswaPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    sukses?: string;
    tanggal?: string;
    rombelId?: string;
  }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "TATA_USAHA",
    "GURU",
  ]);
  const params = await searchParams;
  const bisaTulis = session.role !== "KEPALA_MADRASAH";
  const madrasahId = session.madrasahId;
  const scope = await ambilGuruScope(session);
  const tanggalStr = params.tanggal ?? tanggalHariIni();
  const tanggal = parseTanggal(tanggalStr) ?? parseTanggal(tanggalHariIni())!;

  const rombelList = await prisma.rombel.findMany({
    where: { madrasahId, deletedAt: null, tingkat: { jenjang: { isAktif: true, deletedAt: null } }, ...whereRombelScope(scope) },
    orderBy: [{ tahunAjaran: { nama: "desc" } }, { nama: "asc" }],
    include: { tingkat: { include: { jenjang: true } }, tahunAjaran: true },
  });
  const rombel =
    rombelList.find((r) => r.id === params.rombelId) ?? rombelList[0] ?? null;

  const penempatan = rombel
    ? await prisma.penempatanSiswa.findMany({
        where: {
          madrasahId,
          rombelId: rombel.id,
          tahunAjaranId: rombel.tahunAjaranId,
          siswa: { deletedAt: null, status: "AKTIF" },
        },
        orderBy: { siswa: { nama: "asc" } },
        include: { siswa: true },
      })
    : [];

  const tersimpan = rombel
    ? await prisma.absensiSiswa.findMany({
        where: {
          madrasahId,
          tanggal,
          siswaId: { in: penempatan.map((p) => p.siswaId) },
        },
      })
    : [];
  const petaAbsensi = new Map(tersimpan.map((a) => [a.siswaId, a]));
  const rekap = STATUS_ABSENSI_LIST.map((status) => ({
    status,
    jumlah: tersimpan.filter((a) => a.status === status).length,
  }));

  return (
    <>
      <PageTitle
        title="Absensi Siswa"
        description={formatTanggal(tanggal)}
      />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />
      <GuruScopeNotice scope={scope} />

      <form method="get" className="mb-6 flex flex-col gap-3 sm:max-w-2xl sm:flex-row sm:items-end">
        <div className="w-full min-w-0 flex-1">
          <Field label="Tanggal">
            <input name="tanggal" type="date" defaultValue={tanggalStr} className={inputClass} />
          </Field>
        </div>
        <div className="w-full min-w-0 flex-1">
          <Field label="Rombel">
            <select name="rombelId" defaultValue={rombel?.id ?? ""} className={inputClass}>
              {rombelList.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.tingkat.jenjang.kode} · {r.tingkat.nama} · {r.nama} ({r.tahunAjaran.nama})
                </option>
              ))}
            </select>
          </Field>
        </div>
        <button type="submit" className={buttonClass}>
          Tampilkan
        </button>
      </form>

      {!rombel ? (
        <Card>
          <p className="py-6 text-center text-sm text-slate-500">
            {scope.terbatas
              ? "Belum ada rombel ampuan/wali kelas untukmu pada tahun ajaran aktif."
              : "Belum ada rombel. Buat rombel dulu di menu Kelas & Rombel."}
          </p>
        </Card>
      ) : (
        <>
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
                : `Tersimpan ${tersimpan.length} dari ${penempatan.length} siswa.`}
            </span>
          </div>
          <Card>
            <form action={simpanAbsensiSiswa}>
              <input type="hidden" name="tanggal" value={tanggalStr} />
              <input type="hidden" name="rombelId" value={rombel.id} />
              <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Nama Siswa</th>
                    <th className={thClass}>NIS</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {penempatan.length === 0 ? (
                    <EmptyRow colSpan={4} text="Belum ada siswa aktif di rombel ini." />
                  ) : (
                    penempatan.map((p) => {
                      const absensi = petaAbsensi.get(p.siswaId);
                      return (
                        <tr key={p.id}>
                          <td className={tdClass}>{p.siswa.nama}</td>
                          <td className={tdClass}>{p.siswa.nis ?? "—"}</td>
                          <td className={tdClass}>
                            <select
                              name={`status_${p.siswaId}`}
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
                              name={`keterangan_${p.siswaId}`}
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
              {bisaTulis && penempatan.length > 0 ? (
                <button type="submit" className={`${buttonClass} mt-4`}>
                  Simpan Absensi
                </button>
              ) : null}
            </form>
          </Card>
        </>
      )}
    </>
  );
}
