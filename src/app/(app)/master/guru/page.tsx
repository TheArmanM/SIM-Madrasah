import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { hapusGuru, tambahGuru, ubahGuru } from "@/app/actions/master";
import { tenantPunyaFitur } from "@/lib/fitur";
import { FormUnggahBerkas, ThumbnailBerkas } from "@/components/berkas-ui";
import { SuccessBanner } from "@/components/ui";
import { ModalAksi } from "@/components/modal-aksi";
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
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "TATA_USAHA",
    "GURU",
  ]);
  const { error, sukses } = await searchParams;
  const bisaTulis =
    session.role === "ADMIN_MADRASAH" || session.role === "TATA_USAHA";

  const daftar = await prisma.guru.findMany({
    where: { madrasahId: session.madrasahId, deletedAt: null },
    orderBy: { nama: "asc" },
  });
  const uploadAktif = await tenantPunyaFitur(session.madrasahId, "UPLOAD_BERKAS");
  const fotoGuru = uploadAktif
    ? await prisma.berkas.findMany({
        where: {
          madrasahId: session.madrasahId,
          kategori: "FOTO_GURU",
          deletedAt: null,
          guruId: { not: null },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, guruId: true, mimeType: true, namaAman: true },
      })
    : [];
  const fotoPerGuru = new Map<string, (typeof fotoGuru)[number]>();
  for (const f of fotoGuru) {
    if (f.guruId && !fotoPerGuru.has(f.guruId)) fotoPerGuru.set(f.guruId, f);
  }

  return (
    <>
      <PageTitle title="Data Guru" />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      {session.role === "ADMIN_MADRASAH" && !session.aksesBantuanId ? (
        <p className="mb-4">
          <a
            href="/impor-data?jenis=guru"
            className="rounded-lg border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            Impor Data Guru
          </a>
        </p>
      ) : null}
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
                    <td className={tdClass}>
                      <span className="flex items-center gap-2.5">
                        {fotoPerGuru.get(g.id) ? (
                          <ThumbnailBerkas
                            berkas={fotoPerGuru.get(g.id)!}
                            className="h-10 w-10 rounded-full"
                          />
                        ) : null}
                        <span className="font-medium">{g.nama}</span>
                      </span>
                    </td>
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
                        <div className="inline-flex items-center gap-1.5"><EditHapus jenis="Guru" nama={g.nama} idValue={g.id} editAction={ubahGuru} hapusAction={hapusGuru}>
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
                        {uploadAktif && !session.aksesBantuanId ? (
                          <ModalAksi
                            pemicu={fotoPerGuru.has(g.id) ? "Ganti Foto" : "Unggah Foto"}
                            judul={fotoPerGuru.has(g.id) ? "Ganti Foto Guru" : "Unggah Foto Guru"}
                            subjudul={g.nama}
                            varian="unggah"
                            labelUtama="Unggah"
                            formIdUtama={`unggah-foto-guru-${g.id}`}
                          >
                            <FormUnggahBerkas
                              kategori="FOTO_GURU"
                              kembaliKe="/master/guru"
                              guruId={g.id}
                              denganKeterangan={false}
                              tanpaTombol
                              formId={`unggah-foto-guru-${g.id}`}
                            />
                          </ModalAksi>
                        ) : null}</div>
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
