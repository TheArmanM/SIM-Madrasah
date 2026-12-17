import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { simpanSikapRapor } from "@/app/actions/nilai";
import {
  formatNilai,
  konteksAktif,
  nilaiAkhirSiswa,
  predikat,
} from "@/lib/nilai";
import { STATUS_ABSENSI_LABEL, STATUS_ABSENSI_LIST } from "@/lib/kegiatan";
import { ambilGuruScope, scopeBolehRombelWali, scopeMapelUntukRombel, whereRombelScope } from "@/lib/guru-scope";
import { GuruScopeNotice } from "@/components/guru-scope-notice";
import { PrintButton } from "@/components/print-button";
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

export default async function RaporPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    sukses?: string;
    rombelId?: string;
    siswaId?: string;
  }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "TATA_USAHA",
    "GURU",
  ]);
  const params = await searchParams;
  const madrasahId = session.madrasahId;
  const scope = await ambilGuruScope(session);
  const { tahunAjaran, semester } = await konteksAktif(madrasahId);

  const rombelList = await prisma.rombel.findMany({
    where: {
      madrasahId,
      deletedAt: null,
      tingkat: { jenjang: { isAktif: true, deletedAt: null } },
      ...(tahunAjaran ? { tahunAjaranId: tahunAjaran.id } : {}),
      ...whereRombelScope(scope),
    },
    orderBy: { nama: "asc" },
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
  const siswaTerpilih =
    penempatan.find((p) => p.siswaId === params.siswaId)?.siswa ??
    penempatan[0]?.siswa ??
    null;

  const tampilRapor = Boolean(semester && rombel && siswaTerpilih);
  const [barisNilaiMentah, sikap, absensi] = tampilRapor
    ? await Promise.all([
        nilaiAkhirSiswa({
          madrasahId,
          semesterId: semester!.id,
          rombelId: rombel!.id,
          siswaId: siswaTerpilih!.id,
        }),
        prisma.sikapRapor.findFirst({
          where: {
            madrasahId,
            siswaId: siswaTerpilih!.id,
            semesterId: semester!.id,
          },
        }),
        prisma.absensiSiswa.groupBy({
          by: ["status"],
          where: {
            madrasahId,
            siswaId: siswaTerpilih!.id,
            ...(tahunAjaran?.tanggalMulai || tahunAjaran?.tanggalSelesai
              ? {
                  tanggal: {
                    ...(tahunAjaran.tanggalMulai
                      ? { gte: tahunAjaran.tanggalMulai }
                      : {}),
                    ...(tahunAjaran.tanggalSelesai
                      ? { lte: tahunAjaran.tanggalSelesai }
                      : {}),
                  },
                }
              : {}),
          },
          _count: { _all: true },
        }),
      ])
    : [[], null, []];
  // Guru: nilai rapor hanya mata pelajaran ampuan di rombel ini.
  const mapelDiizinkan = rombel ? scopeMapelUntukRombel(scope, rombel.id) : null;
  const barisNilai =
    mapelDiizinkan === null
      ? barisNilaiMentah
      : barisNilaiMentah.filter((b) => mapelDiizinkan.includes(b.mataPelajaranId));
  const bisaTulis =
    session.role !== "KEPALA_MADRASAH" &&
    (!scope.terbatas || (rombel ? scopeBolehRombelWali(scope, rombel.id) : false));
  const petaAbsensi = new Map(absensi.map((a) => [a.status, a._count._all]));
  const rataRata =
    barisNilai.filter((b) => b.nilaiAkhir !== null).length === 0
      ? null
      : barisNilai.reduce((s, b) => s + (b.nilaiAkhir ?? 0), 0) /
        barisNilai.filter((b) => b.nilaiAkhir !== null).length;

  return (
    <>
      <div className="print:hidden">
        <PageTitle
          title="Rapor Siswa"
          description={
            semester
              ? `Rapor semester ${semester.tipe === "GANJIL" ? "Ganjil" : "Genap"} ${semester.tahunAjaran.nama}.`
              : "Rapor semester aktif."
          }
        />
        <ErrorBanner message={params.error} />
        <SuccessBanner message={params.sukses} />
        <GuruScopeNotice scope={scope} />
        {scope.terbatas && rombel ? (
          <p className="mb-4 text-sm text-slate-600">
            Kamu melihat rapor rombel ampuan/wali kelasmu; nilai yang tampil hanya
            mata pelajaran ampuanmu di rombel ini.
            {scopeBolehRombelWali(scope, rombel.id)
              ? " Sebagai wali kelas kamu dapat mengisi sikap dan catatan wali."
              : " Sikap dan catatan wali diisi oleh wali kelas."}
          </p>
        ) : null}
      </div>

      {!semester ? (
        <Card>
          <p className="py-6 text-center text-sm text-slate-500">
            Semester aktif belum diatur. Aktifkan tahun ajaran di menu{" "}
            <Link href="/master/tahun-ajaran" className="font-semibold text-emerald-800 underline">
              Tahun Ajaran
            </Link>{" "}
            terlebih dahulu.
          </p>
        </Card>
      ) : (
        <>
          <form method="get" className="mb-6 flex flex-col gap-3 print:hidden sm:max-w-2xl sm:flex-row sm:items-end">
            <div className="w-full min-w-0 flex-1">
              <Field label="Rombel">
                <select name="rombelId" defaultValue={rombel?.id ?? ""} className={inputClass}>
                  {rombelList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.tingkat.jenjang.kode} · {r.tingkat.nama} · {r.nama}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="w-full min-w-0 flex-1">
              <Field label="Siswa">
                <select
                  name="siswaId"
                  defaultValue={siswaTerpilih?.id ?? ""}
                  className={inputClass}
                >
                  {penempatan.map((p) => (
                    <option key={p.id} value={p.siswaId}>
                      {p.siswa.nama}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <button type="submit" className={buttonClass}>
              Tampilkan
            </button>
          </form>

          {!rombel || !siswaTerpilih ? (
            <Card>
              <p className="py-6 text-center text-sm text-slate-500">
                {scope.terbatas ? "Belum ada rombel ampuan/wali kelas atau siswa aktif untukmu pada tahun ajaran aktif." : "Belum ada rombel/siswa aktif pada tahun ajaran aktif."}
              </p>
            </Card>
          ) : (
            <>
              <Card>
                <div className="mb-4 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-emerald-950">
                      Rapor {session.madrasahNama ?? "Madrasah"}
                    </h2>
                    <p className="text-sm text-slate-600">
                      Semester {semester.tipe === "GANJIL" ? "Ganjil" : "Genap"} · Tahun
                      Ajaran {semester.tahunAjaran.nama}
                    </p>
                  </div>
                  <PrintButton />
                </div>

                <dl className="mb-5 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-slate-500">Nama Siswa</dt>
                    <dd className="font-semibold text-slate-800">{siswaTerpilih.nama}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">NIS / NISN</dt>
                    <dd className="font-semibold text-slate-800">
                      {siswaTerpilih.nis ?? "—"} / {siswaTerpilih.nisn ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Jenjang / Tingkat</dt>
                    <dd className="font-semibold text-slate-800">
                      {rombel.tingkat.jenjang.nama} · {rombel.tingkat.nama}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Rombel</dt>
                    <dd className="font-semibold text-slate-800">{rombel.nama}</dd>
                  </div>
                </dl>

                <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                  <table className={tableClass}>
                  <thead>
                    <tr>
                      <th className={thClass}>Mata Pelajaran</th>
                      <th className={thClass}>Nilai Akhir</th>
                      <th className={thClass}>Predikat</th>
                      <th className={thClass}>KKM</th>
                      <th className={thClass}>Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {barisNilai.length === 0 ? (
                      <EmptyRow
                        colSpan={5}
                        text={scope.terbatas ? "Belum ada komponen nilai mata pelajaran ampuanmu untuk rombel ini semester ini." : "Belum ada komponen nilai untuk rombel ini semester ini."}
                      />
                    ) : (
                      barisNilai.map((b) => (
                        <tr key={b.mataPelajaranId}>
                          <td className={tdClass}>
                            {b.kode} · {b.nama}
                          </td>
                          <td className={`${tdClass} font-semibold`}>
                            {formatNilai(b.nilaiAkhir)}
                          </td>
                          <td className={tdClass}>
                            {b.nilaiAkhir === null ? "—" : predikat(b.nilaiAkhir)}
                          </td>
                          <td className={tdClass}>{b.kkm}</td>
                          <td className={tdClass}>
                            {b.tuntas === null
                              ? "Belum dinilai"
                              : b.tuntas
                                ? "Tuntas"
                                : "Belum tuntas"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                </div>

                <div className="mt-5 grid gap-5 text-sm sm:grid-cols-2">
                  <div>
                    <h3 className="mb-1 font-bold text-emerald-950">Ringkasan</h3>
                    <p className="text-slate-700">
                      Rata-rata nilai akhir: <strong>{formatNilai(rataRata)}</strong>
                      {rataRata !== null ? ` (predikat ${predikat(rataRata)})` : ""}
                    </p>
                    <p className="mt-2 font-semibold text-slate-700">Kehadiran</p>
                    <ul className="text-slate-700">
                      {STATUS_ABSENSI_LIST.map((s) => (
                        <li key={s}>
                          {STATUS_ABSENSI_LABEL[s]}: {petaAbsensi.get(s) ?? 0} hari
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="mb-1 font-bold text-emerald-950">Sikap &amp; Catatan</h3>
                    <p className="text-slate-700">
                      Predikat sikap: <strong>{sikap?.predikatSikap ?? "—"}</strong>
                    </p>
                    {sikap?.deskripsiSikap ? (
                      <p className="mt-1 text-slate-700">{sikap.deskripsiSikap}</p>
                    ) : null}
                    {sikap?.ekstrakurikuler ? (
                      <p className="mt-2 text-slate-700">
                        <span className="font-semibold">Ekstrakurikuler:</span>{" "}
                        {sikap.ekstrakurikuler}
                      </p>
                    ) : null}
                    {sikap?.catatanWali ? (
                      <p className="mt-2 text-slate-700">
                        <span className="font-semibold">Catatan wali kelas:</span>{" "}
                        {sikap.catatanWali}
                      </p>
                    ) : null}
                    {!sikap ? (
                      <p className="text-slate-500">Belum diisi.</p>
                    ) : null}
                  </div>
                </div>
              </Card>

              {bisaTulis ? (
                <div className="mt-6 print:hidden">
                  <Card>
                    <h2 className="mb-4 font-bold text-emerald-950">
                      Isi Sikap, Ekstrakurikuler &amp; Catatan Wali
                    </h2>
                    <form action={simpanSikapRapor} className="space-y-3">
                      <input type="hidden" name="siswaId" value={siswaTerpilih.id} />
                      <input type="hidden" name="rombelId" value={rombel.id} />
                      <div className="w-40">
                        <Field label="Predikat Sikap">
                          <select
                            name="predikatSikap"
                            defaultValue={sikap?.predikatSikap ?? ""}
                            className={inputClass}
                          >
                            <option value="">— Belum diisi —</option>
                            <option value="A">A (Sangat Baik)</option>
                            <option value="B">B (Baik)</option>
                            <option value="C">C (Cukup)</option>
                            <option value="D">D (Kurang)</option>
                          </select>
                        </Field>
                      </div>
                      <Field label="Deskripsi Sikap">
                        <textarea
                          name="deskripsiSikap"
                          rows={2}
                          defaultValue={sikap?.deskripsiSikap ?? ""}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Ekstrakurikuler">
                        <textarea
                          name="ekstrakurikuler"
                          rows={2}
                          defaultValue={sikap?.ekstrakurikuler ?? ""}
                          className={inputClass}
                          placeholder="Contoh: Pramuka (Baik), Hadrah (Sangat Baik)"
                        />
                      </Field>
                      <Field label="Catatan Wali Kelas">
                        <textarea
                          name="catatanWali"
                          rows={2}
                          defaultValue={sikap?.catatanWali ?? ""}
                          className={inputClass}
                        />
                      </Field>
                      <button type="submit" className={buttonClass}>
                        Simpan Sikap &amp; Catatan
                      </button>
                    </form>
                  </Card>
                  {session.role === "ADMIN_MADRASAH" || session.role === "TATA_USAHA" ? (
                    <p className="mt-4 text-sm">
                      <Link
                        href="/rapor/kenaikan"
                        className="font-semibold text-emerald-800 underline"
                      >
                        Kenaikan kelas / kelulusan rombel →
                      </Link>
                    </p>
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </>
      )}
    </>
  );
}
