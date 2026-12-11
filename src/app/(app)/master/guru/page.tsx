import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { hapusGuru, tambahGuru, ubahGuru } from "@/app/actions/master";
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
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Nama</th>
                <th className={thClass}>NIP</th>
                <th className={thClass}>Jenis Kelamin</th>
                <th className={thClass}>Telepon</th>
                <th className={thClass}>Status</th>
                {bisaTulis ? <th className={thClass}>Aksi</th> : null}
              </tr>
            </thead>
            <tbody>
              {daftar.length === 0 ? (
                <EmptyRow colSpan={bisaTulis ? 6 : 5} text="Belum ada data guru." />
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
                    {bisaTulis ? (
                      <td className={tdClass}>
                        <EditHapus nama={g.nama} idValue={g.id} editAction={ubahGuru} hapusAction={hapusGuru}>
                          <Field label="Nama Lengkap"><input name="nama" required defaultValue={g.nama} className={inputClass} /></Field>
                          <Field label="NIP"><input name="nip" defaultValue={g.nip ?? ""} className={inputClass} /></Field>
                          <Field label="Jenis Kelamin">
                            <select name="jenisKelamin" defaultValue={g.jenisKelamin ?? ""} className={inputClass}>
                              <option value="">— Pilih —</option>
                              <option value="LAKI_LAKI">Laki-laki</option>
                              <option value="PEREMPUAN">Perempuan</option>
                            </select>
                          </Field>
                          <Field label="Tanggal Lahir"><input name="tanggalLahir" type="date" defaultValue={g.tanggalLahir ? g.tanggalLahir.toISOString().slice(0, 10) : ""} className={inputClass} /></Field>
                          <Field label="Email"><input name="email" type="email" defaultValue={g.email ?? ""} className={inputClass} /></Field>
                          <Field label="Telepon"><input name="telepon" defaultValue={g.telepon ?? ""} className={inputClass} /></Field>
                          <Field label="Alamat"><input name="alamat" defaultValue={g.alamat ?? ""} className={inputClass} /></Field>
                          <label className="flex items-center gap-2 text-sm text-slate-700">
                            <input name="isAktif" type="checkbox" defaultChecked={g.isAktif} /> Aktif
                          </label>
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
