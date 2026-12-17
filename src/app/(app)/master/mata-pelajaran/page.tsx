import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { hapusMataPelajaran, tambahMataPelajaran, ubahMataPelajaran } from "@/app/actions/master";
import {
  buttonClass,
  Card,
  EditHapus,
  EmptyRow,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

export default async function MataPelajaranPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "TATA_USAHA",
    "GURU",
  ]);
  const { error } = await searchParams;
  const bisaTulis =
    session.role === "ADMIN_MADRASAH" || session.role === "TATA_USAHA";

  const daftar = await prisma.mataPelajaran.findMany({
    where: { madrasahId: session.madrasahId, deletedAt: null },
    orderBy: { nama: "asc" },
  });

  return (
    <>
      <PageTitle title="Mata Pelajaran" />
      <ErrorBanner message={error} />
      {session.role === "ADMIN_MADRASAH" && !session.aksesBantuanId ? (
        <p className="mb-4">
          <a
            href="/impor-data?jenis=mapel"
            className="rounded-lg border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            Impor Data Mata Pelajaran
          </a>
        </p>
      ) : null}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Kode</th>
                <th className={thClass}>Nama</th>
                <th className={thClass}>Kelompok</th>
                {bisaTulis ? <th className={thClass}>Aksi</th> : null}
              </tr>
            </thead>
            <tbody>
              {daftar.length === 0 ? (
                <EmptyRow colSpan={bisaTulis ? 4 : 3} text="Belum ada mata pelajaran." />
              ) : (
                daftar.map((m) => (
                  <tr key={m.id}>
                    <td className={tdClass}>{m.kode}</td>
                    <td className={tdClass}>{m.nama}</td>
                    <td className={tdClass}>{m.kelompok ?? "—"}</td>
                    {bisaTulis ? (
                      <td className={tdClass}>
                        <EditHapus jenis="Mata Pelajaran" nama={m.nama} idValue={m.id} editAction={ubahMataPelajaran} hapusAction={hapusMataPelajaran}>
                          <Field label="Kode"><input name="kode" required defaultValue={m.kode} className={inputClass} /></Field>
                          <Field label="Nama"><input name="nama" required defaultValue={m.nama} className={inputClass} /></Field>
                          <Field label="Kelompok"><input name="kelompok" defaultValue={m.kelompok ?? ""} className={inputClass} /></Field>
                        </EditHapus>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </Card>
        {bisaTulis ? (
          <Card>
            <h2 className="mb-4 font-semibold">Tambah Mata Pelajaran</h2>
            <form action={tambahMataPelajaran} className="space-y-4">
              <Field label="Kode (contoh MTK)">
                <input name="kode" required className={inputClass} />
              </Field>
              <Field label="Nama">
                <input name="nama" required className={inputClass} />
              </Field>
              <Field label="Kelompok (Umum/Keagamaan/Muatan Lokal)">
                <input name="kelompok" className={inputClass} />
              </Field>
              <button type="submit" className={buttonClass}>
                Tambah
              </button>
            </form>
          </Card>
        ) : null}
      </div>
    </>
  );
}
