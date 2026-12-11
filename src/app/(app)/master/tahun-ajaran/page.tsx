import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { tambahTahunAjaran } from "@/app/actions/master";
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

export default async function TahunAjaranPage({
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

  const daftar = await prisma.tahunAjaran.findMany({
    where: { madrasahId: session.madrasahId, deletedAt: null },
    orderBy: { nama: "desc" },
    include: { semester: { orderBy: { tipe: "asc" } } },
  });

  return (
    <>
      <PageTitle
        title="Tahun Ajaran"
        description="Semester Ganjil dan Genap dibuat otomatis untuk setiap tahun ajaran."
      />
      <ErrorBanner message={error} />
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Tahun Ajaran</th>
                <th className={thClass}>Semester</th>
                <th className={thClass}>Status</th>
              </tr>
            </thead>
            <tbody>
              {daftar.length === 0 ? (
                <EmptyRow colSpan={3} text="Belum ada tahun ajaran." />
              ) : (
                daftar.map((ta) => (
                  <tr key={ta.id}>
                    <td className={tdClass}>{ta.nama}</td>
                    <td className={tdClass}>
                      {ta.semester
                        .map(
                          (s) =>
                            `${s.tipe === "GANJIL" ? "Ganjil" : "Genap"}${s.isAktif ? " (aktif)" : ""}`,
                        )
                        .join(", ")}
                    </td>
                    <td className={tdClass}>
                      {ta.isAktif ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                          Aktif
                        </span>
                      ) : (
                        "—"
                      )}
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
            <h2 className="mb-4 font-semibold">Tambah Tahun Ajaran</h2>
            <form action={tambahTahunAjaran} className="space-y-4">
              <Field label="Nama (contoh 2026/2027)">
                <input name="nama" required className={inputClass} />
              </Field>
              <Field label="Tanggal Mulai">
                <input name="tanggalMulai" type="date" className={inputClass} />
              </Field>
              <Field label="Tanggal Selesai">
                <input
                  name="tanggalSelesai"
                  type="date"
                  className={inputClass}
                />
              </Field>
              <label className="flex items-center gap-2 text-sm">
                <input name="isAktif" type="checkbox" />
                Jadikan tahun ajaran aktif (semester Ganjil ikut aktif)
              </label>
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
