import Link from "next/link";
import type { KategoriBerkas } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import {
  KATEGORI_BERKAS_LABEL,
  KATEGORI_BERKAS_LIST,
  ROLE_TULIS_BERKAS,
  UKURAN_MAKS_BERKAS,
  formatUkuran,
} from "@/lib/berkas";
import { pemakaianBerkasTenant } from "@/lib/storage-berkas";
import { unggahBerkas } from "@/app/actions/berkas";
import { DaftarBerkas } from "@/components/berkas-ui";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  SuccessBanner,
} from "@/components/ui";

const KATEGORI_UNGGAH = KATEGORI_BERKAS_LIST.filter(
  (k) => k !== "BUKTI_BAYAR",
);

export default async function BerkasPage({
  searchParams,
}: {
  searchParams: Promise<{
    kategori?: string;
    error?: string;
    sukses?: string;
  }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "TATA_USAHA",
  ]);
  await requireFitur(session.madrasahId, "UPLOAD_BERKAS");
  const params = await searchParams;
  const madrasahId = session.madrasahId;
  const bolehTulis =
    ROLE_TULIS_BERKAS.includes(session.role) && !session.aksesBantuanId;
  const kategoriFilter = KATEGORI_BERKAS_LIST.includes(
    params.kategori as KategoriBerkas,
  )
    ? (params.kategori as KategoriBerkas)
    : undefined;

  const [daftar, pemakaian, pendaftarList, siswaList, guruList, suratList] =
    await Promise.all([
      prisma.berkas.findMany({
        where: {
          madrasahId,
          deletedAt: null,
          ...(kategoriFilter ? { kategori: kategoriFilter } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      pemakaianBerkasTenant(madrasahId),
      prisma.pendaftarPPDB.findMany({
        where: { madrasahId },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, nama: true, nomorPendaftaran: true },
      }),
      prisma.siswa.findMany({
        where: { madrasahId, deletedAt: null },
        orderBy: { nama: "asc" },
        take: 200,
        select: { id: true, nama: true },
      }),
      prisma.guru.findMany({
        where: { madrasahId, deletedAt: null },
        orderBy: { nama: "asc" },
        take: 200,
        select: { id: true, nama: true },
      }),
      prisma.surat.findMany({
        where: { madrasahId },
        orderBy: { tanggal: "desc" },
        take: 100,
        select: { id: true, nomorSurat: true, perihal: true },
      }),
    ]);
  const persenKuota = Math.min(
    100,
    Math.round((pemakaian.totalBytes / pemakaian.kuotaBytes) * 100),
  );

  return (
    <div>
      <PageTitle
        title="Berkas & Foto"
        description={`Unggah berkas PPDB, foto siswa/guru, arsip surat, dan aset landing page. Maks ${formatUkuran(UKURAN_MAKS_BERKAS)} per berkas (JPEG/PNG/WebP/PDF), tersimpan aman per madrasah dan hanya dapat dibuka role yang berhak.`}
      />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />

      <Card className="mb-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-emerald-950">
            Pemakaian Penyimpanan
          </h2>
          <p className="text-sm text-slate-600 tabular-nums">
            {pemakaian.jumlah} dari {pemakaian.jumlahMaks} berkas ·{" "}
            {formatUkuran(pemakaian.totalBytes)} dari{" "}
            {formatUkuran(pemakaian.kuotaBytes)}
          </p>
        </div>
        <div
          className="mt-3 h-3 overflow-hidden rounded-full bg-emerald-50 ring-1 ring-emerald-100"
          role="progressbar"
          aria-valuenow={persenKuota}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Persentase kuota penyimpanan terpakai"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-amber-500 transition-all"
            style={{ width: `${persenKuota}%` }}
          />
        </div>
        <p className="mt-2 text-xs leading-5 text-slate-500">
          Penyimpanan mode database terbatas untuk tahap awal. Bila kuota
          mulai penuh, hubungi operator platform untuk jalur object storage
          (penyimpanan berkas khusus) tanpa mengubah data berkas yang ada.
        </p>
      </Card>

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-[380px_1fr]">
        {bolehTulis ? (
          <Card className="self-start">
            <h2 className="mb-4 font-semibold text-emerald-950">
              Unggah Berkas
            </h2>
            <form action={unggahBerkas} className="space-y-4">
              <input type="hidden" name="kembaliKe" value="/berkas" />
              <Field label="Kategori">
                <select name="kategori" required className={inputClass} defaultValue="PPDB">
                  {KATEGORI_UNGGAH.map((k) => (
                    <option key={k} value={k}>
                      {KATEGORI_BERKAS_LABEL[k]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label={`Berkas (JPEG/PNG/WebP/PDF, maks ${formatUkuran(UKURAN_MAKS_BERKAS)})`}
              >
                <input
                  name="berkas"
                  type="file"
                  required
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="block w-full min-h-11 rounded-xl border border-slate-300/90 bg-white px-3 py-2 text-base sm:text-sm text-slate-800 file:mr-3 file:min-h-9 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white"
                />
              </Field>
              <Field label="Keterangan (opsional)">
                <input name="keterangan" className={inputClass} />
              </Field>
              <details className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
                <summary className="min-h-11 cursor-pointer list-none text-sm font-semibold text-emerald-900 sm:min-h-0 [&::-webkit-details-marker]:hidden">
                  Tautkan ke data terkait (opsional)
                </summary>
                <div className="mt-3 space-y-3">
                  <Field label="Pendaftar PPDB">
                    <select name="pendaftarPPDBId" className={inputClass} defaultValue="">
                      <option value="">— Tidak ditautkan —</option>
                      {pendaftarList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nomorPendaftaran} · {p.nama}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Siswa">
                    <select name="siswaId" className={inputClass} defaultValue="">
                      <option value="">— Tidak ditautkan —</option>
                      {siswaList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nama}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Guru">
                    <select name="guruId" className={inputClass} defaultValue="">
                      <option value="">— Tidak ditautkan —</option>
                      {guruList.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.nama}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Surat">
                    <select name="suratId" className={inputClass} defaultValue="">
                      <option value="">— Tidak ditautkan —</option>
                      {suratList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nomorSurat} · {s.perihal}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              </details>
              <button type="submit" className={buttonClass}>
                Unggah Berkas
              </button>
              <p className="text-xs leading-5 text-slate-500">
                Berkas PPDB, foto, dan arsip surat selalu privat. Logo, hero,
                dan galeri baru tampil publik setelah dipasang di{" "}
                <Link href="/landing" className="font-semibold text-emerald-800 underline">
                  Landing Page
                </Link>{" "}
                dan disetujui Kepala Madrasah.
              </p>
            </form>
          </Card>
        ) : null}

        <Card className="self-start">
          <h2 className="mb-4 font-semibold text-emerald-950">
            Daftar Berkas
          </h2>
          <form method="get" className="mb-4 flex flex-wrap gap-2">
            <select
              name="kategori"
              defaultValue={kategoriFilter ?? ""}
              className={`${inputClass} w-auto`}
              aria-label="Filter kategori berkas"
            >
              <option value="">Semua kategori</option>
              {KATEGORI_BERKAS_LIST.map((k) => (
                <option key={k} value={k}>
                  {KATEGORI_BERKAS_LABEL[k]}
                </option>
              ))}
            </select>
            <button type="submit" className={buttonClass}>
              Saring
            </button>
          </form>
          <DaftarBerkas
            daftar={daftar}
            kembaliKe={
              kategoriFilter ? `/berkas?kategori=${kategoriFilter}` : "/berkas"
            }
            bolehHapus={bolehTulis}
            kosong={
              kategoriFilter
                ? `Belum ada ${KATEGORI_BERKAS_LABEL[kategoriFilter].toLowerCase()}.`
                : "Belum ada berkas. Unggah berkas pertama lewat form di samping."
            }
          />
        </Card>
      </div>
    </div>
  );
}
