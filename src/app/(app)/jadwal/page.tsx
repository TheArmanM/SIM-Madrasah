import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSemesterAktif, getTahunAjaranAktif } from "@/lib/konteks";
import { requireRole } from "@/lib/auth";
import { tambahJadwal, tambahRuang } from "@/app/actions/kegiatan";
import { HARI_LABEL, HARI_LIST, menitKeJam } from "@/lib/kegiatan";
import { ambilGuruScope } from "@/lib/guru-scope";
import { GuruScopeNotice } from "@/components/guru-scope-notice";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  SuccessBanner,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

export default async function JadwalPage({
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
  const { error, sukses, rombelId } = await searchParams;
  const bisaTulis =
    session.role === "ADMIN_MADRASAH" || session.role === "TATA_USAHA";
  const madrasahId = session.madrasahId;
  const scope = await ambilGuruScope(session);

  const [tahunAktif, semesterAktif] = await Promise.all([
    getTahunAjaranAktif(madrasahId),
    getSemesterAktif(madrasahId),
  ]);

  const [rombelList, mapelList, guruList, ruangList] = await Promise.all([
    prisma.rombel.findMany({
      where: {
        madrasahId,
        deletedAt: null,
        tingkat: { jenjang: { isAktif: true, deletedAt: null } },
        ...(tahunAktif ? { tahunAjaranId: tahunAktif.id } : {}),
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
    prisma.ruang.findMany({
      where: { madrasahId, deletedAt: null },
      orderBy: { nama: "asc" },
    }),
  ]);

  const jadwalList =
    tahunAktif && semesterAktif
      ? await prisma.jadwalPelajaran.findMany({
          where: {
            madrasahId,
            tahunAjaranId: tahunAktif.id,
            semesterId: semesterAktif.id,
            ...(rombelId ? { rombelId } : {}),
            // Guru hanya melihat jadwal mengajarnya sendiri.
            ...(scope.terbatas ? { guruId: { in: scope.guruIds } } : {}),
          },
          orderBy: [{ jamMulaiMenit: "asc" }],
          include: { rombel: true, mataPelajaran: true, guru: true, ruang: true },
        })
      : [];

  return (
    <>
      <PageTitle
        title="Jadwal Pelajaran"
        description={
          tahunAktif && semesterAktif
            ? `Tahun ajaran ${tahunAktif.nama}, semester ${semesterAktif.tipe === "GANJIL" ? "Ganjil" : "Genap"}.`
            : undefined
        }
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <GuruScopeNotice scope={scope} />
      {!tahunAktif || !semesterAktif ? (
        <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tahun ajaran/semester aktif belum diatur. Buka{" "}
          <Link href="/master/tahun-ajaran" className="font-semibold underline">
            menu Tahun Ajaran
          </Link>{" "}
          untuk menambah dan mengaktifkannya sebelum membuat jadwal.
        </p>
      ) : null}

      <form method="get" className="mb-6 flex flex-col gap-3 sm:max-w-md sm:flex-row sm:items-end">
        <div className="w-full min-w-0 flex-1">
          <Field label="Filter Rombel">
            <select name="rombelId" defaultValue={rombelId ?? ""} className={inputClass}>
              <option value="">{scope.terbatas ? "— Semua rombel ampuan —" : "— Semua rombel —"}</option>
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

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          {HARI_LIST.map((hari) => {
            const perHari = jadwalList.filter((j) => j.hari === hari);
            if (perHari.length === 0) return null;
            return (
              <Card key={hari}>
                <h2 className="mb-3 font-semibold">{HARI_LABEL[hari]}</h2>
                <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                  <table className={tableClass}>
                  <thead>
                    <tr>
                      <th className={thClass}>Jam</th>
                      <th className={thClass}>Rombel</th>
                      <th className={thClass}>Mata Pelajaran</th>
                      <th className={thClass}>Guru</th>
                      <th className={thClass}>Ruang</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perHari.map((j) => (
                      <tr key={j.id}>
                        <td className={tdClass}>
                          {menitKeJam(j.jamMulaiMenit)}–{menitKeJam(j.jamSelesaiMenit)}
                        </td>
                        <td className={tdClass}>{j.rombel.nama}</td>
                        <td className={tdClass}>{j.mataPelajaran.nama}</td>
                        <td className={tdClass}>{j.guru.nama}</td>
                        <td className={tdClass}>{j.ruang?.nama ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </Card>
            );
          })}
          {jadwalList.length === 0 && tahunAktif && semesterAktif ? (
            <Card>
              <p className="py-6 text-center text-sm text-slate-500">
                {scope.terbatas ? "Belum ada jadwal mengajar untukmu pada semester aktif ini." : "Belum ada jadwal untuk semester aktif ini."}
              </p>
            </Card>
          ) : null}
        </div>

        {bisaTulis ? (
          <div className="min-w-0 space-y-6">
            <Card>
              <h2 className="mb-4 font-semibold">Tambah Jadwal</h2>
              <form action={tambahJadwal} className="space-y-4">
                <Field label="Rombel">
                  <select name="rombelId" required className={inputClass} defaultValue={rombelId ?? ""}>
                    <option value="">— Pilih rombel —</option>
                    {rombelList.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.tingkat.jenjang.kode} · {r.tingkat.nama} · {r.nama}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Mata Pelajaran">
                  <select name="mataPelajaranId" required className={inputClass} defaultValue="">
                    <option value="">— Pilih mata pelajaran —</option>
                    {mapelList.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nama}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Guru">
                  <select name="guruId" required className={inputClass} defaultValue="">
                    <option value="">— Pilih guru —</option>
                    {guruList.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nama}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Ruang (opsional)">
                  <select name="ruangId" className={inputClass} defaultValue="">
                    <option value="">— Tanpa ruang —</option>
                    {ruangList.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nama}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Hari">
                  <select name="hari" required className={inputClass} defaultValue="SENIN">
                    {HARI_LIST.map((h) => (
                      <option key={h} value={h}>
                        {HARI_LABEL[h]}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Jam Mulai">
                    <input name="jamMulai" type="time" required className={inputClass} />
                  </Field>
                  <Field label="Jam Selesai">
                    <input name="jamSelesai" type="time" required className={inputClass} />
                  </Field>
                </div>
                <button type="submit" className={buttonClass}>
                  Tambah Jadwal
                </button>
              </form>
            </Card>
            <Card>
              <h2 className="mb-4 font-semibold">Tambah Ruang</h2>
              <form action={tambahRuang} className="space-y-4">
                <Field label="Nama Ruang">
                  <input name="nama" required className={inputClass} placeholder="Ruang 1A" />
                </Field>
                <Field label="Kapasitas (opsional)">
                  <input name="kapasitas" type="number" min="1" className={inputClass} />
                </Field>
                <button type="submit" className={buttonClass}>
                  Tambah Ruang
                </button>
              </form>
            </Card>
          </div>
        ) : null}
      </div>
    </>
  );
}
