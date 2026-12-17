import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { hapusSiswa, tambahSiswa, ubahSiswa } from "@/app/actions/master";
import { tenantPunyaFitur } from "@/lib/fitur";
import { ambilGuruScope, whereRombelScope, whereSiswaScope } from "@/lib/guru-scope";
import { GuruScopeNotice } from "@/components/guru-scope-notice";
import { FormUnggahBerkas, ThumbnailBerkas } from "@/components/berkas-ui";
import { SuccessBanner } from "@/components/ui";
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
  const madrasahId = session.madrasahId;
  // Guru hanya siswa rombel ampuan/wali tahun ajaran aktif.
  const scope = await ambilGuruScope(session);

  const [daftar, rombelList] = await Promise.all([
    prisma.siswa.findMany({
      where: { madrasahId, deletedAt: null, ...whereSiswaScope(scope) },
      orderBy: { nama: "asc" },
      include: {
        waliMurid: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
          take: 1,
          select: { nama: true, noWhatsApp: true, telepon: true },
        },
        penempatanSiswa: {
          ...(scope.terbatas
            ? {
                where: {
                  rombelId: { in: scope.rombelIds },
                  ...(scope.tahunAjaranId
                    ? { tahunAjaranId: scope.tahunAjaranId }
                    : {}),
                },
              }
            : {}),
          orderBy: { createdAt: "desc" },
          take: 1,
          include: { rombel: true, tahunAjaran: true },
        },
      },
    }),
    prisma.rombel.findMany({
      where: {
        madrasahId,
        deletedAt: null,
        tingkat: { jenjang: { isAktif: true, deletedAt: null } },
        ...whereRombelScope(scope),
      },
      orderBy: [{ tahunAjaran: { nama: "desc" } }, { nama: "asc" }],
      include: { tingkat: { include: { jenjang: true } }, tahunAjaran: true },
    }),
  ]);

  const uploadAktif = await tenantPunyaFitur(session.madrasahId, "UPLOAD_BERKAS");
  const fotoSiswa =
    uploadAktif && daftar.length > 0
      ? await prisma.berkas.findMany({
          where: {
            madrasahId,
            kategori: "FOTO_SISWA",
            deletedAt: null,
            siswaId: { in: daftar.map((s) => s.id) },
          },
          orderBy: { createdAt: "desc" },
          select: { id: true, siswaId: true, mimeType: true, namaAman: true },
        })
      : [];
  const fotoPerSiswa = new Map<string, (typeof fotoSiswa)[number]>();
  for (const f of fotoSiswa) {
    if (f.siswaId && !fotoPerSiswa.has(f.siswaId)) fotoPerSiswa.set(f.siswaId, f);
  }

  return (
    <>
      <PageTitle
        title="Data Siswa"
        description={
          scope.terbatas
            ? "Menampilkan siswa rombel yang kamu ampu dan rombel wali kelasmu pada tahun ajaran aktif."
            : undefined
        }
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <GuruScopeNotice scope={scope} />
      <p className="mb-4">
        <a
          href="/api/ekspor/siswa"
          className="rounded-lg border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
        >
          Unduh CSV Siswa
        </a>
        {session.role === "ADMIN_MADRASAH" && !session.aksesBantuanId ? (
          <a
            href="/impor-data?jenis=siswa"
            className="ml-2 rounded-lg border border-emerald-700 px-3 py-1.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            Impor Data Siswa
          </a>
        ) : null}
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
                <EmptyRow colSpan={bisaTulis ? 6 : 5} text={scope.terbatas ? "Belum ada siswa di rombel ampuan/wali kelasmu." : "Belum ada data siswa."} />
              ) : (
                daftar.map((s) => {
                  const penempatan = s.penempatanSiswa[0];
                  return (
                    <tr key={s.id}>
                      <td className={tdClass}>
                        <span className="flex items-center gap-2.5">
                          {fotoPerSiswa.get(s.id) ? (
                            <ThumbnailBerkas
                              berkas={fotoPerSiswa.get(s.id)!}
                              className="h-10 w-10 rounded-full"
                            />
                          ) : null}
                          <span className="font-medium">{s.nama}</span>
                        </span>
                      </td>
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
                            <Field label="No. WhatsApp Siswa"><input name="noWhatsApp" inputMode="tel" placeholder="08..." defaultValue={s.noWhatsApp ?? ""} className={inputClass} /></Field>
                            <Field label="Nama Wali"><input name="namaWali" defaultValue={s.waliMurid[0]?.nama ?? ""} className={inputClass} /></Field>
                            <Field label="No. WhatsApp Wali"><input name="noWhatsAppWali" inputMode="tel" placeholder="08..." defaultValue={s.waliMurid[0]?.noWhatsApp ?? s.waliMurid[0]?.telepon ?? ""} className={inputClass} /></Field>
                            <Field label="Alamat"><input name="alamat" defaultValue={s.alamat ?? ""} className={inputClass} /></Field>
                            <Field label="Status">
                              <select name="status" defaultValue={s.status} className={inputClass}>
                                {["AKTIF", "CUTI", "PINDAH", "LULUS", "KELUAR"].map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                            </Field>
                          </EditHapus>
                          {uploadAktif && !session.aksesBantuanId ? (
                            <details className="mt-1.5">
                              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-center text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100 sm:min-h-0 sm:text-xs [&::-webkit-details-marker]:hidden">
                                {fotoPerSiswa.has(s.id) ? "Ganti Foto" : "Unggah Foto"}
                              </summary>
                              <div className="animate-naik mt-2 w-[min(16rem,calc(100vw-6rem))] rounded-2xl border border-emerald-100 bg-gradient-to-b from-emerald-50/70 to-white p-3.5 shadow-lg">
                                <FormUnggahBerkas
                                  kategori="FOTO_SISWA"
                                  kembaliKe="/master/siswa"
                                  siswaId={s.id}
                                  denganKeterangan={false}
                                  labelTombol="Unggah Foto Siswa"
                                />
                              </div>
                            </details>
                          ) : null}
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
              <Field label="No. WhatsApp Siswa (opsional)">
                <input name="noWhatsApp" inputMode="tel" placeholder="08..." className={inputClass} />
              </Field>
              <Field label="Nama Wali (opsional)">
                <input name="namaWali" className={inputClass} />
              </Field>
              <Field label="No. WhatsApp Wali (opsional)">
                <input name="noWhatsAppWali" inputMode="tel" placeholder="08..." className={inputClass} />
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
