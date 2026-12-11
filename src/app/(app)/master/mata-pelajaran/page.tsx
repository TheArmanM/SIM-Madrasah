import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { tambahMataPelajaran } from "@/app/actions/master";
import {
  buttonClass,
  Card,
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
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Kode</th>
                <th className={thClass}>Nama</th>
                <th className={thClass}>Kelompok</th>
              </tr>
            </thead>
            <tbody>
              {daftar.length === 0 ? (
                <EmptyRow colSpan={3} text="Belum ada mata pelajaran." />
              ) : (
                daftar.map((m) => (
                  <tr key={m.id}>
                    <td className={tdClass}>{m.kode}</td>
                    <td className={tdClass}>{m.nama}</td>
                    <td className={tdClass}>{m.kelompok ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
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
