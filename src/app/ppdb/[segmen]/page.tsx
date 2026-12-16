import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession, validasiTenant } from "@/lib/auth";
import { daftarPPDBPublik, perbaruiPendaftarPPDB } from "@/app/actions/ppdb";
import { tenantPunyaFitur } from "@/lib/fitur";
import { DaftarBerkas, FormUnggahBerkas } from "@/components/berkas-ui";
import { formatTanggal, parseTanggal, tanggalHariIni } from "@/lib/kegiatan";
import {
  STATUS_PENDAFTAR_LABEL,
  STATUS_PENDAFTAR_LIST,
  STATUS_PENGISI_KUOTA,
} from "@/lib/ppdb";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  SuccessBanner,
} from "@/components/ui";

// Satu segmen dinamis untuk dua keperluan:
// - /ppdb/<slug-madrasah>  -> formulir pendaftaran publik (tanpa login)
// - /ppdb/<id-pendaftar>   -> detail pendaftar untuk admin madrasah sesi
export default async function PpdbSegmenPage({
  params,
  searchParams,
}: {
  params: Promise<{ segmen: string }>;
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const { segmen } = await params;
  const sp = await searchParams;
  const mentah = await getSession();
  const hasilTenant = mentah?.madrasahId ? await validasiTenant(mentah) : null;
  const session = hasilTenant?.session;

  if (
    session &&
    hasilTenant.statusLangganan !== "NONAKTIF" &&
    !hasilTenant.penghapusanDiminta &&
    ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "TATA_USAHA"].includes(session.role)
  ) {
    const pendaftar = await prisma.pendaftarPPDB.findFirst({
      where: { id: segmen, madrasahId: session.madrasahId },
      include: {
        gelombang: {
          include: {
            tahunAjaran: { select: { nama: true } },
            jenjang: { select: { kode: true, nama: true } },
            pendaftar: { select: { status: true } },
          },
        },
        siswa: { select: { id: true, nama: true } },
      },
    });
    if (pendaftar) {
      const bisaTulis = session.role !== "KEPALA_MADRASAH";
      const terisi = pendaftar.gelombang.pendaftar.filter((p) =>
        STATUS_PENGISI_KUOTA.includes(p.status),
      ).length;
      const rombelList = bisaTulis
        ? await prisma.rombel.findMany({
            where: {
              madrasahId: session.madrasahId,
              deletedAt: null,
              tingkat: { jenjang: { isAktif: true, deletedAt: null } },
              tahunAjaranId: pendaftar.gelombang.tahunAjaranId,
            },
            orderBy: { nama: "asc" },
            include: { tingkat: { include: { jenjang: true } } },
          })
        : [];
      const uploadAktif = await tenantPunyaFitur(
        session.madrasahId,
        "UPLOAD_BERKAS",
      );
      const berkasTerunggah = uploadAktif
        ? await prisma.berkas.findMany({
            where: {
              madrasahId: session.madrasahId,
              pendaftarPPDBId: pendaftar.id,
              deletedAt: null,
            },
            orderBy: { createdAt: "desc" },
          })
        : [];
      const berkas: Array<[string, string, boolean]> = [
        ["berkasKk", "Kartu Keluarga (KK)", pendaftar.berkasKk],
        ["berkasAkta", "Akta Kelahiran", pendaftar.berkasAkta],
        ["berkasIjazah", "Ijazah / SKL", pendaftar.berkasIjazah],
        ["berkasFoto", "Pas Foto", pendaftar.berkasFoto],
      ];
      return (
        <main className="mx-auto min-h-screen w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
          <Link href="/ppdb" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline sm:min-h-0">
            ← Kembali ke PPDB
          </Link>
          <div className="mt-4">
            <PageTitle
              title={pendaftar.nama}
              description={`${pendaftar.nomorPendaftaran} · ${pendaftar.gelombang.nama} (${pendaftar.gelombang.tahunAjaran.nama}) · Status: ${STATUS_PENDAFTAR_LABEL[pendaftar.status]}`}
            />
          </div>
          <ErrorBanner message={sp.error} />
          <SuccessBanner message={sp.sukses} />
          <Card>
            <dl className="grid gap-3 text-sm md:grid-cols-2">
              <div><dt className="text-slate-500">NISN</dt><dd>{pendaftar.nisn ?? "-"}</dd></div>
              <div>
                <dt className="text-slate-500">Tanggal Lahir</dt>
                <dd>{pendaftar.tanggalLahir ? formatTanggal(pendaftar.tanggalLahir) : "-"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Jenis Kelamin</dt>
                <dd>
                  {pendaftar.jenisKelamin === "LAKI_LAKI"
                    ? "Laki-laki"
                    : pendaftar.jenisKelamin === "PEREMPUAN"
                      ? "Perempuan"
                      : "-"}
                </dd>
              </div>
              <div><dt className="text-slate-500">Asal Sekolah</dt><dd>{pendaftar.asalSekolah ?? "-"}</dd></div>
              <div><dt className="text-slate-500">Nama Wali</dt><dd>{pendaftar.namaWali}</dd></div>
              <div><dt className="text-slate-500">Telepon/WhatsApp Wali</dt><dd>{pendaftar.noWhatsAppWali ?? pendaftar.teleponWali}</dd></div>
              <div><dt className="text-slate-500">Email</dt><dd>{pendaftar.email ?? "-"}</dd></div>
              <div><dt className="text-slate-500">Alamat</dt><dd>{pendaftar.alamat ?? "-"}</dd></div>
              <div>
                <dt className="text-slate-500">Kuota Gelombang</dt>
                <dd>Terisi {terisi} dari {pendaftar.gelombang.kuota}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Data Siswa</dt>
                <dd>{pendaftar.siswa ? `Sudah dibuat (${pendaftar.siswa.nama})` : "Belum dibuat"}</dd>
              </div>
            </dl>
          </Card>

          {bisaTulis ? (
            <div className="mt-6">
              <Card>
                <h2 className="mb-4 font-semibold text-emerald-950">
                  Verifikasi Berkas & Status
                </h2>
                <form
                  action={perbaruiPendaftarPPDB.bind(null, pendaftar.id)}
                  className="space-y-4"
                >
                  <div className="grid gap-2 md:grid-cols-2">
                    {berkas.map(([name, label, checked]) => (
                      <label key={name} className="flex items-center gap-2 text-sm text-slate-700">
                        <input name={name} type="checkbox" defaultChecked={checked} />
                        {label} sudah diterima
                      </label>
                    ))}
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Status Pendaftar">
                      <select name="status" className={inputClass} defaultValue={pendaftar.status}>
                        {STATUS_PENDAFTAR_LIST.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_PENDAFTAR_LABEL[s]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Tempatkan ke Rombel (saat diterima)">
                      <select name="rombelId" className={inputClass} defaultValue="">
                        <option value="">— Tanpa penempatan —</option>
                        {rombelList.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.tingkat.jenjang.kode} {r.tingkat.nama} · {r.nama}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label="Telepon/WhatsApp Wali">
                    <input name="teleponWali" inputMode="tel" className={inputClass} defaultValue={pendaftar.noWhatsAppWali ?? pendaftar.teleponWali} />
                  </Field>
                  <Field label="Catatan">
                    <textarea
                      name="catatan"
                      rows={3}
                      className={inputClass}
                      defaultValue={pendaftar.catatan ?? ""}
                    />
                  </Field>
                  <p className="text-xs text-slate-500">
                    Mengubah status menjadi Diterima/Daftar Ulang otomatis membuat
                    data siswa (dan wali murid) bila belum ada. Penerimaan ditolak
                    bila kuota gelombang sudah penuh.
                  </p>
                  <button type="submit" className={buttonClass}>
                    Simpan
                  </button>
                </form>
              </Card>
            </div>
          ) : (
            <p className="mt-6 text-sm text-slate-600">
              Berkas: {berkas.map(([, label, ok]) => `${label} ${ok ? "✓" : "✗"}`).join(" · ")}
              {pendaftar.catatan ? ` · Catatan: ${pendaftar.catatan}` : ""}
            </p>
          )}

          {uploadAktif ? (
            <div className="mt-6">
              <Card>
                <h2 className="mb-1 font-semibold text-emerald-950">
                  Berkas Terunggah
                </h2>
                <p className="mb-4 text-sm text-slate-600">
                  Scan/foto KK, akta, ijazah, dan pas foto pendaftar ini.
                  Berkas privat: hanya Admin, Kepala, dan Tata Usaha madrasah
                  ini yang dapat membukanya.
                </p>
                <DaftarBerkas
                  daftar={berkasTerunggah}
                  kembaliKe={`/ppdb/${pendaftar.id}`}
                  bolehHapus={bisaTulis && !session.aksesBantuanId}
                  kosong="Belum ada berkas terunggah untuk pendaftar ini."
                />
                {bisaTulis && !session.aksesBantuanId ? (
                  <div className="mt-5 border-t border-emerald-900/[0.07] pt-5">
                    <FormUnggahBerkas
                      kategori="PPDB"
                      kembaliKe={`/ppdb/${pendaftar.id}`}
                      pendaftarPPDBId={pendaftar.id}
                      denganJenisPPDB
                      labelTombol="Unggah Berkas PPDB"
                    />
                  </div>
                ) : null}
              </Card>
            </div>
          ) : null}
        </main>
      );
    }
  }

  // --- Halaman publik berdasarkan slug madrasah ---
  const madrasah = await prisma.madrasah.findFirst({
    where: { slug: segmen, deletedAt: null, statusLangganan: { not: "NONAKTIF" }, hapusDimintaAt: null },
    select: { id: true, nama: true, slug: true, alamat: true, telepon: true },
  });
  if (!madrasah) notFound();

  const hariIni = parseTanggal(tanggalHariIni())!;
  const jenjangAktif = await prisma.jenjang.findMany({
    where: { madrasahId: madrasah.id, deletedAt: null, isAktif: true },
    orderBy: { urutan: "asc" },
    select: { kode: true },
  });
  const gelombangList = await prisma.gelombangPPDB.findMany({
    where: {
      madrasahId: madrasah.id,
      isAktif: true,
      OR: [
        { jenjang: { isAktif: true, deletedAt: null } },
        ...(jenjangAktif.length > 0 ? [{ jenjangId: null }] : []),
      ],
    },
    orderBy: { tanggalMulai: "asc" },
    include: {
      tahunAjaran: { select: { nama: true } },
      jenjang: { select: { kode: true, nama: true } },
      pendaftar: { select: { status: true } },
    },
  });
  const gelombangTerbuka = gelombangList.filter(
    (g) => g.tanggalSelesai >= hariIni,
  );

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      <p className="mb-3 inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
        PPDB
      </p>
      <h1 className="text-3xl font-bold leading-[1.18] tracking-[-0.025em] text-emerald-950">{madrasah.nama}</h1>
      <p className="mt-2 text-sm text-slate-600">
        Penerimaan Peserta Didik Baru
        {madrasah.alamat ? ` · ${madrasah.alamat}` : ""}
        {madrasah.telepon ? ` · ${madrasah.telepon}` : ""}
      </p>
      <div className="mt-6">
        <ErrorBanner message={sp.error} />
        <SuccessBanner message={sp.sukses} />
      </div>

      {gelombangList.length > 0 ? (
        <div className="mb-6 space-y-3">
          {gelombangList.map((g) => {
            const terisi = g.pendaftar.filter((p) =>
              STATUS_PENGISI_KUOTA.includes(p.status),
            ).length;
            const terbuka = g.tanggalSelesai >= hariIni;
            return (
              <Card key={g.id}>
                <p className="font-semibold text-emerald-950">
                  {g.nama} · Tahun Ajaran {g.tahunAjaran.nama}
                  {g.jenjang ? ` · ${g.jenjang.kode}` : jenjangAktif.length ? ` · ${jenjangAktif.map((j) => j.kode).join(", ")}` : ""}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {formatTanggal(g.tanggalMulai)} – {formatTanggal(g.tanggalSelesai)} ·
                  Kuota {g.kuota} (terisi {terisi}) ·{" "}
                  {terbuka ? "Pendaftaran dibuka" : "Pendaftaran ditutup"}
                </p>
              </Card>
            );
          })}
        </div>
      ) : null}

      {gelombangTerbuka.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600">
            Saat ini belum ada gelombang PPDB yang dibuka. Silakan hubungi
            madrasah untuk informasi pendaftaran berikutnya.
          </p>
        </Card>
      ) : (
        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">
            Formulir Pendaftaran
          </h2>
          <form action={daftarPPDBPublik.bind(null, madrasah.slug)} className="space-y-4">
            <div className="hidden" aria-hidden="true">
              <label>
                Website
                <input name="website" type="text" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <Field label="Gelombang">
              <select name="gelombangId" required className={inputClass} defaultValue="">
                <option value="">— Pilih gelombang —</option>
                {gelombangTerbuka.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama} · {g.tahunAjaran.nama}
                    {g.jenjang ? ` · ${g.jenjang.kode}` : jenjangAktif.length ? ` · ${jenjangAktif.map((j) => j.kode).join(", ")}` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Nama Calon Siswa">
              <input name="nama" required className={inputClass} />
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="NISN (opsional)">
                <input name="nisn" className={inputClass} inputMode="numeric" />
              </Field>
              <Field label="Tanggal Lahir">
                <input name="tanggalLahir" type="date" className={inputClass} />
              </Field>
              <Field label="Jenis Kelamin">
                <select name="jenisKelamin" className={inputClass} defaultValue="">
                  <option value="">— Pilih —</option>
                  <option value="LAKI_LAKI">Laki-laki</option>
                  <option value="PEREMPUAN">Perempuan</option>
                </select>
              </Field>
              <Field label="Asal Sekolah (opsional)">
                <input name="asalSekolah" className={inputClass} />
              </Field>
              <Field label="Nama Wali">
                <input name="namaWali" required className={inputClass} />
              </Field>
              <Field label="Telepon Wali (WhatsApp)">
                <input name="teleponWali" required className={inputClass} inputMode="tel" />
              </Field>
              <Field label="Email (opsional)">
                <input name="email" type="email" className={inputClass} />
              </Field>
            </div>
            <Field label="Alamat (opsional)">
              <textarea name="alamat" rows={2} className={inputClass} />
            </Field>
            <button type="submit" className={`${buttonClass} w-full`}>
              Kirim Pendaftaran
            </button>
            <p className="text-xs text-slate-500">
              Setelah terkirim, Anda menerima nomor pendaftaran. Berkas fisik
              (KK, akta, ijazah, foto) diserahkan ke madrasah untuk verifikasi.
            </p>
          </form>
        </Card>
      )}
    </main>
  );
}
