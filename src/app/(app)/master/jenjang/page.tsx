import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  hapusRombel,
  tambahJenjang,
  tambahRombel,
  tambahTingkat,
  ubahRombel,
} from "@/app/actions/master";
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

export default async function JenjangPage({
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

  const [jenjangList, tingkatList, rombelList, tahunAjaranList, guruList] =
    await Promise.all([
      prisma.jenjang.findMany({
        where: { madrasahId, deletedAt: null },
        orderBy: { urutan: "asc" },
      }),
      prisma.tingkat.findMany({
        where: { madrasahId, deletedAt: null },
        orderBy: [{ jenjang: { urutan: "asc" } }, { urutan: "asc" }],
        include: { jenjang: true },
      }),
      prisma.rombel.findMany({
        where: { madrasahId, deletedAt: null },
        orderBy: [{ tahunAjaran: { nama: "desc" } }, { nama: "asc" }],
        include: {
          tingkat: { include: { jenjang: true } },
          tahunAjaran: true,
          _count: { select: { penempatanSiswa: true } },
        },
      }),
      prisma.tahunAjaran.findMany({
        where: { madrasahId, deletedAt: null },
        orderBy: { nama: "desc" },
      }),
      prisma.guru.findMany({
        where: { madrasahId, deletedAt: null, isAktif: true },
        orderBy: { nama: "asc" },
        select: { id: true, nama: true },
      }),
    ]);

  return (
    <>
      <PageTitle
        title="Jenjang, Tingkat & Rombel"
        description="Struktur kelas fleksibel untuk RA, MI, MTs, MA, dan MAK."
      />
      <ErrorBanner message={error} />

      <div className="space-y-6">
        <Card>
          <h2 className="mb-3 font-semibold">Jenjang</h2>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Kode</th>
                <th className={thClass}>Nama</th>
                <th className={thClass}>Urutan</th>
              </tr>
            </thead>
            <tbody>
              {jenjangList.length === 0 ? (
                <EmptyRow colSpan={3} text="Belum ada jenjang." />
              ) : (
                jenjangList.map((j) => (
                  <tr key={j.id}>
                    <td className={tdClass}>{j.kode}</td>
                    <td className={tdClass}>{j.nama}</td>
                    <td className={tdClass}>{j.urutan}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
          {bisaTulis ? (
            <form
              action={tambahJenjang}
              className="mt-4 grid gap-3 sm:grid-cols-[120px_1fr_100px_auto]"
            >
              <input name="kode" required placeholder="Kode" className={inputClass} />
              <input name="nama" required placeholder="Nama jenjang" className={inputClass} />
              <input name="urutan" type="number" placeholder="Urutan" className={inputClass} />
              <button type="submit" className={buttonClass}>
                Tambah Jenjang
              </button>
            </form>
          ) : null}
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold">Tingkat</h2>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Jenjang</th>
                <th className={thClass}>Tingkat</th>
                <th className={thClass}>Urutan</th>
              </tr>
            </thead>
            <tbody>
              {tingkatList.length === 0 ? (
                <EmptyRow colSpan={3} text="Belum ada tingkat." />
              ) : (
                tingkatList.map((t) => (
                  <tr key={t.id}>
                    <td className={tdClass}>{t.jenjang.kode}</td>
                    <td className={tdClass}>{t.nama}</td>
                    <td className={tdClass}>{t.urutan}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
          {bisaTulis ? (
            <form
              action={tambahTingkat}
              className="mt-4 grid gap-3 sm:grid-cols-[180px_1fr_100px_auto]"
            >
              <select name="jenjangId" required className={inputClass}>
                {jenjangList.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.kode} — {j.nama}
                  </option>
                ))}
              </select>
              <input
                name="nama"
                required
                placeholder="Contoh: Kelas 7"
                className={inputClass}
              />
              <input name="urutan" type="number" placeholder="Urutan" className={inputClass} />
              <button type="submit" className={buttonClass}>
                Tambah Tingkat
              </button>
            </form>
          ) : null}
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold">Rombongan Belajar (Rombel)</h2>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Rombel</th>
                <th className={thClass}>Tingkat</th>
                <th className={thClass}>Tahun Ajaran</th>
                <th className={thClass}>Kapasitas</th>
                <th className={thClass}>Siswa</th>
                {bisaTulis ? <th className={thClass}>Aksi</th> : null}
              </tr>
            </thead>
            <tbody>
              {rombelList.length === 0 ? (
                <EmptyRow colSpan={bisaTulis ? 6 : 5} text="Belum ada rombel." />
              ) : (
                rombelList.map((r) => (
                  <tr key={r.id}>
                    <td className={tdClass}>{r.nama}</td>
                    <td className={tdClass}>
                      {r.tingkat.jenjang.kode} · {r.tingkat.nama}
                    </td>
                    <td className={tdClass}>{r.tahunAjaran.nama}</td>
                    <td className={tdClass}>{r.kapasitas ?? "—"}</td>
                    <td className={tdClass}>{r._count.penempatanSiswa}</td>
                    {bisaTulis ? (
                      <td className={tdClass}>
                        <EditHapus nama={`rombel ${r.nama}`} idValue={r.id} editAction={ubahRombel} hapusAction={hapusRombel}>
                          <Field label="Nama Rombel"><input name="nama" required defaultValue={r.nama} className={inputClass} /></Field>
                          <Field label="Tingkat">
                            <select name="tingkatId" required defaultValue={r.tingkatId} className={inputClass}>
                              {tingkatList.map((t) => (
                                <option key={t.id} value={t.id}>{t.jenjang.kode} · {t.nama}</option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Tahun Ajaran">
                            <select name="tahunAjaranId" required defaultValue={r.tahunAjaranId} className={inputClass}>
                              {tahunAjaranList.map((ta) => (
                                <option key={ta.id} value={ta.id}>{ta.nama}</option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Wali Kelas">
                            <select name="waliKelasId" defaultValue={r.waliKelasId ?? ""} className={inputClass}>
                              <option value="">— Belum ada —</option>
                              {guruList.map((g) => (
                                <option key={g.id} value={g.id}>{g.nama}</option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Kapasitas"><input name="kapasitas" type="number" min={1} defaultValue={r.kapasitas ?? ""} className={inputClass} /></Field>
                        </EditHapus>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
          {bisaTulis ? (
            <form action={tambahRombel} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tingkat">
                  <select name="tingkatId" required className={inputClass}>
                    {tingkatList.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.jenjang.kode} · {t.nama}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Tahun Ajaran">
                  <select name="tahunAjaranId" required className={inputClass}>
                    {tahunAjaranList.map((ta) => (
                      <option key={ta.id} value={ta.id}>
                        {ta.nama}
                        {ta.isAktif ? " (aktif)" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Nama Rombel (contoh 7A)">
                  <input name="nama" required className={inputClass} />
                </Field>
                <Field label="Kapasitas">
                  <input name="kapasitas" type="number" min={1} className={inputClass} />
                </Field>
              </div>
              <button type="submit" className={buttonClass}>
                Tambah Rombel
              </button>
            </form>
          ) : null}
        </Card>
      </div>
    </>
  );
}
