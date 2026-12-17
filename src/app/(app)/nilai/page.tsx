import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { aturKkm, buatKomponenNilai } from "@/app/actions/nilai";
import {
  JENIS_KOMPONEN_LABEL,
  JENIS_KOMPONEN_LIST,
  KKM_DEFAULT,
  konteksAktif,
} from "@/lib/nilai";
import { formatTanggal } from "@/lib/kegiatan";
import { ambilGuruScope, whereMapelScope, wherePasanganScope } from "@/lib/guru-scope";
import { GuruScopeNotice, OpsiPasanganAmpuan } from "@/components/guru-scope-notice";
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

export default async function NilaiPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    sukses?: string;
    rombelId?: string;
    mataPelajaranId?: string;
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
  const { tahunAjaran, semester } = await konteksAktif(madrasahId);

  const [rombelList, mapelList, guruList, kkmList] = await Promise.all([
    prisma.rombel.findMany({
      where: {
        madrasahId,
        deletedAt: null,
        tingkat: { jenjang: { isAktif: true, deletedAt: null } },
        ...(tahunAjaran ? { tahunAjaranId: tahunAjaran.id } : {}),
        ...(scope.terbatas ? { id: { in: scope.rombelAmpuanIds } } : {}),
      },
      orderBy: { nama: "asc" },
      include: { tingkat: { include: { jenjang: true } } },
    }),
    prisma.mataPelajaran.findMany({
      where: { madrasahId, deletedAt: null, ...(scope.terbatas ? { id: { in: scope.mapelIds } } : {}) },
      orderBy: { nama: "asc" },
    }),
    prisma.guru.findMany({
      where: { madrasahId, deletedAt: null, isAktif: true, ...(scope.terbatas ? { id: { in: scope.guruIds } } : {}) },
      orderBy: { nama: "asc" },
    }),
    prisma.kkmMapel.findMany({ where: { madrasahId, ...whereMapelScope(scope) } }),
  ]);
  const kkmMap = new Map(kkmList.map((k) => [k.mataPelajaranId, k.kkm]));

  const komponenList = semester
    ? await prisma.komponenNilai.findMany({
        where: {
          madrasahId,
          semesterId: semester.id,
          ...(params.rombelId ? { rombelId: params.rombelId } : {}),
          ...(params.mataPelajaranId
            ? { mataPelajaranId: params.mataPelajaranId }
            : {}),
          ...wherePasanganScope(scope),
        },
        orderBy: [{ rombel: { nama: "asc" } }, { createdAt: "desc" }],
        include: {
          rombel: true,
          mataPelajaran: true,
          guru: true,
          _count: { select: { nilaiSiswa: true } },
        },
      })
    : [];

  return (
    <>
      <PageTitle
        title="Penilaian"
        description={
          semester
            ? `Komponen nilai semester ${semester.tipe === "GANJIL" ? "Ganjil" : "Genap"} ${semester.tahunAjaran.nama}. Nilai akhir adalah rata-rata tertimbang bobot komponen.`
            : "Komponen nilai per rombel dan mata pelajaran."
        }
      />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />
      <GuruScopeNotice scope={scope} />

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
          <div className="mb-6 flex flex-wrap gap-3">
            <Link href="/nilai/rekap" className={buttonClass}>
              Rekap Nilai &amp; Peringkat
            </Link>
            <Link
              href="/rapor"
              className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
            >
              Rapor Siswa
            </Link>
          </div>

          <form method="get" className="mb-6 flex flex-col gap-3 sm:max-w-2xl sm:flex-row sm:items-end">
            <div className="w-full min-w-0 flex-1">
              <Field label="Filter Rombel">
                <select name="rombelId" defaultValue={params.rombelId ?? ""} className={inputClass}>
                  <option value="">{scope.terbatas ? "— Semua rombel ampuan —" : "— Semua rombel —"}</option>
                  {rombelList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.tingkat.jenjang.kode} · {r.tingkat.nama} · {r.nama}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="w-full min-w-0 flex-1">
              <Field label="Filter Mata Pelajaran">
                <select
                  name="mataPelajaranId"
                  defaultValue={params.mataPelajaranId ?? ""}
                  className={inputClass}
                >
                  <option value="">{scope.terbatas ? "— Semua mata pelajaran ampuan —" : "— Semua mata pelajaran —"}</option>
                  {mapelList.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.kode} · {m.nama}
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
            <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Komponen</th>
                  <th className={thClass}>Jenis</th>
                  <th className={thClass}>Rombel</th>
                  <th className={thClass}>Mata Pelajaran</th>
                  <th className={thClass}>Guru</th>
                  <th className={thClass}>Bobot</th>
                  <th className={thClass}>Tanggal</th>
                  <th className={thClass}>Terisi</th>
                  <th className={thClass}></th>
                </tr>
              </thead>
              <tbody>
                {komponenList.length === 0 ? (
                  <EmptyRow colSpan={9} text="Belum ada komponen nilai semester ini." />
                ) : (
                  komponenList.map((k) => (
                    <tr key={k.id}>
                      <td className={tdClass}>{k.nama}</td>
                      <td className={tdClass}>{JENIS_KOMPONEN_LABEL[k.jenis]}</td>
                      <td className={tdClass}>{k.rombel.nama}</td>
                      <td className={tdClass}>{k.mataPelajaran.nama}</td>
                      <td className={tdClass}>{k.guru?.nama ?? "—"}</td>
                      <td className={tdClass}>{k.bobot}%</td>
                      <td className={tdClass}>
                        {k.tanggal ? formatTanggal(k.tanggal) : "—"}
                      </td>
                      <td className={tdClass}>{k._count.nilaiSiswa} siswa</td>
                      <td className={tdClass}>
                        <Link
                          href={`/nilai/input?komponenId=${k.id}`}
                          className="font-semibold text-emerald-800 underline"
                        >
                          Input Nilai
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
          </Card>

          {bisaTulis ? (
            <div className="mt-6 grid gap-4 sm:gap-6 lg:grid-cols-2">
              <Card>
                <h2 className="mb-4 font-bold text-emerald-950">Buat Komponen Nilai</h2>
                <form action={buatKomponenNilai} className="space-y-3">
                  {scope.terbatas ? (
                    <Field label="Kelas & Mata Pelajaran Ampuan">
                      <select name="pasangan" required className={inputClass} defaultValue="">
                        <OpsiPasanganAmpuan scope={scope} />
                      </select>
                    </Field>
                  ) : (
                    <>
                      <Field label="Rombel">
                        <select name="rombelId" required className={inputClass}>
                          <option value="">— Pilih rombel —</option>
                          {rombelList.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.tingkat.jenjang.kode} · {r.tingkat.nama} · {r.nama}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Mata Pelajaran">
                        <select name="mataPelajaranId" required className={inputClass}>
                          <option value="">— Pilih mata pelajaran —</option>
                          {mapelList.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.kode} · {m.nama}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Guru (opsional)">
                        <select name="guruId" defaultValue="" className={inputClass}>
                          <option value="">— Tanpa guru —</option>
                          {guruList.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.nama}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </>
                  )}
                  <Field label="Nama Komponen (contoh: Tugas 1, UTS)">
                    <input name="nama" required className={inputClass} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
                    <Field label="Jenis">
                      <select name="jenis" defaultValue="TUGAS" className={inputClass}>
                        {JENIS_KOMPONEN_LIST.map((j) => (
                          <option key={j} value={j}>
                            {JENIS_KOMPONEN_LABEL[j]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Bobot (%)">
                      <input
                        name="bobot"
                        type="number"
                        min={1}
                        max={100}
                        required
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Tanggal (opsional)">
                      <input name="tanggal" type="date" className={inputClass} />
                    </Field>
                  </div>
                  <button type="submit" className={buttonClass}>
                    Buat Komponen
                  </button>
                </form>
              </Card>

              <Card>
                <h2 className="mb-4 font-bold text-emerald-950">KKM per Mata Pelajaran</h2>
                <form action={aturKkm} className="mb-4 flex flex-col gap-3 min-[420px]:flex-row min-[420px]:items-end">
                  <div className="w-full min-w-0 flex-1">
                    <Field label="Mata Pelajaran">
                      <select name="mataPelajaranId" required className={inputClass}>
                        <option value="">— Pilih mata pelajaran —</option>
                        {mapelList.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.kode} · {m.nama}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <div className="w-full min-[420px]:w-28">
                    <Field label="KKM">
                      <input
                        name="kkm"
                        type="number"
                        min={0}
                        max={100}
                        required
                        defaultValue={KKM_DEFAULT}
                        className={inputClass}
                      />
                    </Field>
                  </div>
                  <button type="submit" className={buttonClass}>
                    Simpan
                  </button>
                </form>
                <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                  <table className={tableClass}>
                  <thead>
                    <tr>
                      <th className={thClass}>Mata Pelajaran</th>
                      <th className={thClass}>KKM</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mapelList.length === 0 ? (
                      <EmptyRow colSpan={2} text="Belum ada mata pelajaran." />
                    ) : (
                      mapelList.map((m) => (
                        <tr key={m.id}>
                          <td className={tdClass}>
                            {m.kode} · {m.nama}
                          </td>
                          <td className={tdClass}>
                            {kkmMap.get(m.id) ?? `${KKM_DEFAULT} (bawaan)`}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
                </div>
              </Card>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
