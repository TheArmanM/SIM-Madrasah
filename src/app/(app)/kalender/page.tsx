import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { tambahAgenda } from "@/app/actions/kegiatan";
import {
  formatTanggal,
  JENIS_AGENDA_LABEL,
  JENIS_AGENDA_LIST,
  parseTanggal,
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

export default async function KalenderPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireTenant();
  const { error, sukses } = await searchParams;
  const bisaTulis =
    session.role === "ADMIN_MADRASAH" || session.role === "TATA_USAHA";
  const hariIni = parseTanggal(tanggalHariIni())!;

  const daftar = await prisma.agendaMadrasah.findMany({
    where: {
      madrasahId: session.madrasahId,
      OR: [
        { tanggalMulai: { gte: hariIni } },
        { tanggalSelesai: { gte: hariIni } },
      ],
    },
    orderBy: { tanggalMulai: "asc" },
    take: 100,
  });

  return (
    <>
      <PageTitle title="Kalender Akademik" description="Agenda, pengumuman, libur, dan ujian mendatang." />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Tanggal</th>
                <th className={thClass}>Jenis</th>
                <th className={thClass}>Judul</th>
                <th className={thClass}>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {daftar.length === 0 ? (
                <EmptyRow colSpan={4} text="Belum ada agenda mendatang." />
              ) : (
                daftar.map((a) => (
                  <tr key={a.id}>
                    <td className={tdClass}>
                      {formatTanggal(a.tanggalMulai)}
                      {a.tanggalSelesai &&
                      a.tanggalSelesai.getTime() !== a.tanggalMulai.getTime()
                        ? ` – ${formatTanggal(a.tanggalSelesai)}`
                        : ""}
                    </td>
                    <td className={tdClass}>{JENIS_AGENDA_LABEL[a.jenis]}</td>
                    <td className={tdClass}>{a.judul}</td>
                    <td className={tdClass}>{a.deskripsi ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </Card>
        {bisaTulis ? (
          <Card>
            <h2 className="mb-4 font-semibold">Tambah Agenda</h2>
            <form action={tambahAgenda} className="space-y-4">
              <Field label="Judul">
                <input name="judul" required className={inputClass} placeholder="Ujian Tengah Semester" />
              </Field>
              <Field label="Jenis">
                <select name="jenis" className={inputClass} defaultValue="AGENDA">
                  {JENIS_AGENDA_LIST.map((j) => (
                    <option key={j} value={j}>{JENIS_AGENDA_LABEL[j]}</option>
                  ))}
                </select>
              </Field>
              <Field label="Tanggal Mulai">
                <input name="tanggalMulai" type="date" required defaultValue={tanggalHariIni()} className={inputClass} />
              </Field>
              <Field label="Tanggal Selesai (opsional)">
                <input name="tanggalSelesai" type="date" className={inputClass} />
              </Field>
              <Field label="Deskripsi (opsional)">
                <textarea name="deskripsi" rows={3} className={inputClass} />
              </Field>
              <button type="submit" className={buttonClass}>Tambah Agenda</button>
            </form>
          </Card>
        ) : null}
      </div>
    </>
  );
}
