import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { hapusSiswa, tambahSiswa, ubahSiswa } from "@/app/actions/master";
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

export default async function SiswaPage({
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
  const madrasahId = session.madrasahId;

  const [daftar, rombelList] = await Promise.all([
    prisma.siswa.findMany({
      where: { madrasahId, deletedAt: null },
      orderBy: { nama: "asc" },
      include: {
        penempatanSiswa: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { rombel: true, tahunAjaran: true },
        },
      },
    }),
    prisma.rombel.findMany({
      where: { madrasahId, deletedAt: null, tingkat: { jenjang: { isAktif: true, deletedAt: null } } },
      orderBy: [{ tahunAjaran: { nama: "desc" } }, { nama: "asc" }],
      include: { tingkat: { include: { jenjang: true } }, tahunAjaran: true },
    }),
  ]);

  return (
    <>
      <PageTitle title="Data Siswa" />
      <ErrorBanner message={error} />
      <p className="mb-4">
        <a
          href="/api/ekspor/siswa"
          className="rounded-lg border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
        >
          Unduh CSV Siswa
        </a>
      </p>
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Nama</th>
                <th className={thClass}>NIS</th>
                <th className={thClass}>NISN</th>
                <th className={thClass}>Rombel</th>
                <th className={thClass}>Status</th>
                {bisaTulis ? <th className={thClass}>Aksi</th> : null}
              </tr>
            </thead>
            <tbody>
              {daftar.length === 0 ? (
                <EmptyRow colSpan={bisaTulis ? 6 : 5} text="Belum ada data siswa." />
              ) : (
                daftar.map((s) => {
                  const penempatan = s.penempatanSiswa[0];
                  return (
                    <tr key={s.id}>
                      <td className={tdClass}>{s.nama}</td>
                      <td className={tdClass}>{s.nis ?? "—"}</td>
                      <td className={tdClass}>{s.nisn ?? "—"}</td>
                      <td className={tdClass}>
                        {penempatan
                          ? `${penempatan.rombel.nama} (${penempatan.tahunAjaran.nama})`
                          : "—"}
                      </td>
                      <td className={tdClass}>{s.status}</td>
                      {bisaTulis ? (
                        <td className={tdClass}>
                          <EditHapus nama={s.nama} idValue={s.id} editAction={ubahSiswa} hapusAction={hapusSiswa}>
                            <Field label="Nama Lengkap"><input name="nama" required defaultValue={s.nama} className={inputClass} /></Field>
                            <Field label="NIS"><input name="nis" defaultValue={s.nis ?? ""} className={inputClass} /></Field>
                            <Field label="NISN"><input name="nisn" defaultValue={s.nisn ?? ""} className={inputClass} /></Field>
                            <Field label="Jenis Kelamin">
                              <select name="jenisKelamin" defaultValue={s.jenisKelamin ?? ""} className={inputClass}>
                                <option value="">— Pilih —</option>
                                <option value="LAKI_LAKI">Laki-laki</option>
                                <option value="PEREMPUAN">Perempuan</option>
                              </select>
                            </Field>
                            <Field label="Tanggal Lahir"><input name="tanggalLahir" type="date" defaultValue={s.tanggalLahir ? s.tanggalLahir.toISOString().slice(0, 10) : ""} className={inputClass} /></Field>
                            <Field label="Telepon"><input name="telepon" defaultValue={s.telepon ?? ""} className={inputClass} /></Field>
                            <Field label="Alamat"><input name="alamat" defaultValue={s.alamat ?? ""} className={inputClass} /></Field>
                            <Field label="Status">
                              <select name="status" defaultValue={s.status} className={inputClass}>
                                {["AKTIF", "CUTI", "PINDAH", "LULUS", "KELUAR"].map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                            </Field>
                          </EditHapus>
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
        </Card>
        {bisaTulis ? (
          <Card>
            <h2 className="mb-4 font-semibold">Tambah Siswa</h2>
            <form action={tambahSiswa} className="space-y-4">
              <Field label="Nama Lengkap">
                <input name="nama" required className={inputClass} />
              </Field>
              <Field label="NIS">
                <input name="nis" className={inputClass} />
              </Field>
              <Field label="NISN">
                <input name="nisn" className={inputClass} />
              </Field>
              <Field label="Jenis Kelamin">
                <select name="jenisKelamin" className={inputClass} defaultValue="">
                  <option value="">— Pilih —</option>
                  <option value="LAKI_LAKI">Laki-laki</option>
                  <option value="PEREMPUAN">Perempuan</option>
                </select>
              </Field>
              <Field label="Telepon">
                <input name="telepon" className={inputClass} />
              </Field>
              <Field label="Rombel (opsional)">
                <select name="rombelId" className={inputClass} defaultValue="">
                  <option value="">— Belum ditempatkan —</option>
                  {rombelList.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.tingkat.jenjang.kode} · {r.tingkat.nama} · {r.nama} (
                      {r.tahunAjaran.nama})
                    </option>
                  ))}
                </select>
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
