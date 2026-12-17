import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { buatJenisTagihan, hapusJenisTagihan, ubahJenisTagihan } from "@/app/actions/keuangan";
import {
  formatRupiah,
  PERIODE_LABEL,
  PERIODE_LIST,
  ROLE_LIHAT_KEUANGAN,
  ROLE_TULIS_KEUANGAN,
} from "@/lib/keuangan";
import { KeuanganNav } from "@/components/keuangan-nav";
import {
  buttonClass,
  Card,
  EditHapus,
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

export default async function JenisTagihanPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole(ROLE_LIHAT_KEUANGAN);
  const params = await searchParams;
  const bisaTulis = ROLE_TULIS_KEUANGAN.includes(session.role);

  const jenisList = await prisma.jenisTagihan.findMany({
    where: { madrasahId: session.madrasahId, deletedAt: null },
    orderBy: { nama: "asc" },
    include: { _count: { select: { tagihan: true } } },
  });

  return (
    <div>
      <PageTitle
        title="Jenis Tagihan"
        description="SPP, uang gedung, kegiatan, dan tagihan lain madrasah."
      />
      <KeuanganNav />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">
            Daftar Jenis Tagihan
          </h2>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Nama</th>
                <th className={thClass}>Periode</th>
                <th className={thClass}>Nominal Default</th>
                <th className={thClass}>Tagihan</th>
                <th className={thClass}>Aktif</th>
                {bisaTulis ? <th className={thClass}>Aksi</th> : null}
              </tr>
            </thead>
            <tbody>
              {jenisList.length === 0 ? (
                <EmptyRow colSpan={bisaTulis ? 6 : 5} text="Belum ada jenis tagihan." />
              ) : (
                jenisList.map((j) => (
                  <tr key={j.id}>
                    <td className={tdClass}>
                      <span className="font-medium">{j.nama}</span>
                      {j.deskripsi ? (
                        <span className="block text-xs text-slate-500">
                          {j.deskripsi}
                        </span>
                      ) : null}
                    </td>
                    <td className={tdClass}>{PERIODE_LABEL[j.periode]}</td>
                    <td className={tdClass}>{formatRupiah(j.nominalDefault)}</td>
                    <td className={tdClass}>{j._count.tagihan}</td>
                    <td className={tdClass}>{j.isAktif ? "Ya" : "Tidak"}</td>
                    {bisaTulis ? (
                      <td className={tdClass}>
                        <EditHapus jenis="Jenis Tagihan" nama={j.nama} idValue={j.id} editAction={ubahJenisTagihan} hapusAction={hapusJenisTagihan}>
                          <Field label="Nama"><input name="nama" required defaultValue={j.nama} className={inputClass} /></Field>
                          <Field label="Nominal Default (Rp)"><input name="nominalDefault" type="number" min={0} step={1} required defaultValue={j.nominalDefault} className={inputClass} /></Field>
                          <Field label="Periode">
                            <select name="periode" defaultValue={j.periode} className={inputClass}>
                              {PERIODE_LIST.map((p) => <option key={p} value={p}>{PERIODE_LABEL[p]}</option>)}
                            </select>
                          </Field>
                          <Field label="Deskripsi"><input name="deskripsi" defaultValue={j.deskripsi ?? ""} className={inputClass} /></Field>
                          <label className="flex items-center gap-2 text-sm text-slate-700">
                            <input name="isAktif" type="checkbox" defaultChecked={j.isAktif} /> Aktif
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
        </div>
        {bisaTulis ? (
          <Card>
            <h2 className="mb-3 font-semibold text-emerald-950">
              Buat Jenis Tagihan
            </h2>
            <form action={buatJenisTagihan} className="space-y-4">
              <Field label="Nama (contoh SPP)">
                <input name="nama" required className={inputClass} />
              </Field>
              <Field label="Nominal Default (Rp)">
                <input
                  name="nominalDefault"
                  type="number"
                  min={0}
                  step={1}
                  required
                  placeholder="150000"
                  className={inputClass}
                />
              </Field>
              <Field label="Periode">
                <select name="periode" className={inputClass} defaultValue="BULANAN">
                  {PERIODE_LIST.map((p) => (
                    <option key={p} value={p}>
                      {PERIODE_LABEL[p]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Deskripsi (opsional)">
                <input name="deskripsi" className={inputClass} />
              </Field>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input name="isAktif" type="checkbox" defaultChecked />
                Aktif
              </label>
              <button type="submit" className={buttonClass}>
                Buat Jenis Tagihan
              </button>
            </form>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
