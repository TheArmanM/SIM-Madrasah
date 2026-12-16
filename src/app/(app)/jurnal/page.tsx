import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { tambahJurnal } from "@/app/actions/kegiatan";
import { formatTanggal, tanggalHariIni } from "@/lib/kegiatan";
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

export default async function JurnalPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "TATA_USAHA",
    "GURU",
  ]);
  const { error, sukses } = await searchParams;
  const bisaTulis = session.role !== "KEPALA_MADRASAH";
  const madrasahId = session.madrasahId;

  const [daftar, guruList, rombelList, mapelList] = await Promise.all([
    prisma.jurnalMengajar.findMany({
      where: { madrasahId },
      orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
      take: 50,
      include: { guru: true, rombel: true, mataPelajaran: true },
    }),
    prisma.guru.findMany({
      where: { madrasahId, deletedAt: null, isAktif: true },
      orderBy: { nama: "asc" },
    }),
    prisma.rombel.findMany({
      where: { madrasahId, deletedAt: null, tingkat: { jenjang: { isAktif: true, deletedAt: null } } },
      orderBy: [{ tahunAjaran: { nama: "desc" } }, { nama: "asc" }],
      include: { tingkat: { include: { jenjang: true } }, tahunAjaran: true },
    }),
    prisma.mataPelajaran.findMany({
      where: { madrasahId, deletedAt: null },
      orderBy: { nama: "asc" },
    }),
  ]);

  return (
    <>
      <PageTitle title="Jurnal Mengajar" description="Catatan materi yang diajarkan setiap pertemuan." />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Tanggal</th>
                <th className={thClass}>Guru</th>
                <th className={thClass}>Rombel</th>
                <th className={thClass}>Mata Pelajaran</th>
                <th className={thClass}>Materi</th>
              </tr>
            </thead>
            <tbody>
              {daftar.length === 0 ? (
                <EmptyRow colSpan={5} text="Belum ada jurnal mengajar." />
              ) : (
                daftar.map((j) => (
                  <tr key={j.id}>
                    <td className={tdClass}>{formatTanggal(j.tanggal)}</td>
                    <td className={tdClass}>{j.guru.nama}</td>
                    <td className={tdClass}>{j.rombel.nama}</td>
                    <td className={tdClass}>{j.mataPelajaran.nama}</td>
                    <td className={tdClass}>
                      {j.materi}
                      {j.catatan ? (
                        <span className="block text-xs text-slate-500">{j.catatan}</span>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </Card>
        {bisaTulis ? (
          <Card>
            <h2 className="mb-4 font-semibold">Tambah Jurnal</h2>
            <form action={tambahJurnal} className="space-y-4">
              <Field label="Tanggal">
                <input name="tanggal" type="date" required defaultValue={tanggalHariIni()} className={inputClass} />
              </Field>
              <Field label="Guru">
                <select name="guruId" required className={inputClass} defaultValue="">
                  <option value="">— Pilih guru —</option>
                  {guruList.map((g) => (
                    <option key={g.id} value={g.id}>{g.nama}</option>
                  ))}
                </select>
              </Field>
              <Field label="Rombel">
                <select name="rombelId" required className={inputClass} defaultValue="">
                  <option value="">— Pilih rombel —</option>
                  {rombelList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.tingkat.jenjang.kode} · {r.tingkat.nama} · {r.nama} ({r.tahunAjaran.nama})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Mata Pelajaran">
                <select name="mataPelajaranId" required className={inputClass} defaultValue="">
                  <option value="">— Pilih mata pelajaran —</option>
                  {mapelList.map((m) => (
                    <option key={m.id} value={m.id}>{m.nama}</option>
                  ))}
                </select>
              </Field>
              <Field label="Materi">
                <textarea name="materi" required rows={3} className={inputClass} placeholder="Materi yang diajarkan" />
              </Field>
              <Field label="Catatan (opsional)">
                <textarea name="catatan" rows={2} className={inputClass} />
              </Field>
              <button type="submit" className={buttonClass}>Tambah Jurnal</button>
            </form>
          </Card>
        ) : null}
      </div>
    </>
  );
}
