import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { formatNilai, konteksAktif, predikat, rekapNilaiRombel } from "@/lib/nilai";
import { ambilGuruScope, saringRekapMapel, scopeMapelUntukRombel, whereRombelScope } from "@/lib/guru-scope";
import { GuruScopeNotice } from "@/components/guru-scope-notice";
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

export default async function RekapNilaiPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string; rombelId?: string }>;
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
    include: { tingkat: { include: { jenjang: true } } },
  });
  const rombel =
    rombelList.find((r) => r.id === params.rombelId) ?? rombelList[0] ?? null;

  const rekapMentah =
    semester && rombel
      ? await rekapNilaiRombel({
          madrasahId,
          semesterId: semester.id,
          rombelId: rombel.id,
          tahunAjaranId: rombel.tahunAjaranId,
        })
      : null;
  // Guru: rombel ampuan/wali, kolom nilai hanya mapel ampuan di rombel itu.
  const rekap =
    rekapMentah && rombel
      ? saringRekapMapel(
          rekapMentah.mapelList,
          rekapMentah.baris,
          scopeMapelUntukRombel(scope, rombel.id),
        )
      : null;

  return (
    <>
      <PageTitle
        title="Rekap Nilai & Peringkat"
        description={
          semester
            ? `Nilai akhir per mata pelajaran semester ${semester.tipe === "GANJIL" ? "Ganjil" : "Genap"} ${semester.tahunAjaran.nama}, diurutkan dari rata-rata tertinggi.`
            : "Nilai akhir per mata pelajaran semester aktif."
        }
      />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />
      <GuruScopeNotice scope={scope} />
      <p className="mb-4">
        <a href="/api/ekspor/nilai" className="rounded-lg border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
          {scope.terbatas ? "Unduh CSV Rekap Nilai (Kelas Ampuan/Wali)" : "Unduh CSV Rekap Nilai (Semua Rombel)"}
        </a>
      </p>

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
          <form method="get" className="mb-6 flex flex-col gap-3 sm:max-w-md sm:flex-row sm:items-end">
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
            <button type="submit" className={buttonClass}>
              Tampilkan
            </button>
          </form>

          <Card>
            {!rombel || !rekap ? (
              <p className="py-6 text-center text-sm text-slate-500">
                {scope.terbatas ? "Belum ada rombel ampuan/wali kelas untukmu pada tahun ajaran aktif." : "Belum ada rombel pada tahun ajaran aktif."}
              </p>
            ) : (
              <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <table className={tableClass}>
                  <thead>
                    <tr>
                      <th className={thClass}>Peringkat</th>
                      <th className={thClass}>Nama Siswa</th>
                      {rekap.mapelList.map((m) => (
                        <th key={m.id} className={thClass}>
                          {m.nama}
                        </th>
                      ))}
                      <th className={thClass}>Rata-rata</th>
                      <th className={thClass}>Predikat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rekap.baris.length === 0 ? (
                      <EmptyRow
                        colSpan={4 + rekap.mapelList.length}
                        text="Belum ada siswa aktif di rombel ini."
                      />
                    ) : (
                      rekap.baris.map((b, i) => (
                        <tr key={b.siswaId}>
                          <td className={tdClass}>{b.rataRata === null ? "—" : i + 1}</td>
                          <td className={tdClass}>
                            {b.nama}
                            {b.nis ? (
                              <span className="text-slate-500"> ({b.nis})</span>
                            ) : null}
                          </td>
                          {rekap.mapelList.map((m) => (
                            <td key={m.id} className={tdClass}>
                              {formatNilai(b.nilaiPerMapel.get(m.id))}
                            </td>
                          ))}
                          <td className={`${tdClass} font-semibold`}>
                            {formatNilai(b.rataRata)}
                          </td>
                          <td className={tdClass}>
                            {b.rataRata === null ? "—" : predikat(b.rataRata)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                {rekap.mapelList.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    {scope.terbatas ? "Belum ada komponen nilai mata pelajaran ampuanmu untuk rombel ini semester ini. Buat" : "Belum ada komponen nilai untuk rombel ini semester ini. Buat"}
                    komponen di menu{" "}
                    <Link href="/nilai" className="font-semibold text-emerald-800 underline">
                      Penilaian
                    </Link>
                    .
                  </p>
                ) : null}
              </div>
            )}
          </Card>
        </>
      )}
    </>
  );
}
