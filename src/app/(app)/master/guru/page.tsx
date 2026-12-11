import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { tambahGuru } from "@/app/actions/master";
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

export default async function GuruPage({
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

  const daftar = await prisma.guru.findMany({
    where: { madrasahId: session.madrasahId, deletedAt: null },
    orderBy: { nama: "asc" },
  });

  return (
    <>
      <PageTitle title="Data Guru" />
      <ErrorBanner message={error} />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Nama</th>
                <th className={thClass}>NIP</th>
                <th className={thClass}>Jenis Kelamin</th>
                <th className={thClass}>Telepon</th>
                <th className={thClass}>Status</th>
              </tr>
            </thead>
            <tbody>
              {daftar.length === 0 ? (
                <EmptyRow colSpan={5} text="Belum ada data guru." />
              ) : (
                daftar.map((g) => (
                  <tr key={g.id}>
                    <td className={tdClass}>{g.nama}</td>
                    <td className={tdClass}>{g.nip ?? "—"}</td>
                    <td className={tdClass}>
                      {g.jenisKelamin === "LAKI_LAKI"
                        ? "Laki-laki"
                        : g.jenisKelamin === "PEREMPUAN"
                          ? "Perempuan"
                          : "—"}
                    </td>
                    <td className={tdClass}>{g.telepon ?? "—"}</td>
                    <td className={tdClass}>{g.isAktif ? "Aktif" : "Nonaktif"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
        {bisaTulis ? (
          <Card>
            <h2 className="mb-4 font-semibold">Tambah Guru</h2>
            <form action={tambahGuru} className="space-y-4">
              <Field label="Nama Lengkap">
                <input name="nama" required className={inputClass} />
              </Field>
              <Field label="NIP">
                <input name="nip" className={inputClass} />
              </Field>
              <Field label="Jenis Kelamin">
                <select name="jenisKelamin" className={inputClass} defaultValue="">
                  <option value="">— Pilih —</option>
                  <option value="LAKI_LAKI">Laki-laki</option>
                  <option value="PEREMPUAN">Perempuan</option>
                </select>
              </Field>
              <Field label="Email">
                <input name="email" type="email" className={inputClass} />
              </Field>
              <Field label="Telepon">
                <input name="telepon" className={inputClass} />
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
