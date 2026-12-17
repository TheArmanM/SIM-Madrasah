import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur, tenantPunyaFitur } from "@/lib/fitur";
import {
  STATUS_LANDING_LABEL,
  TEMPLATE_LANDING_LIST,
  WARNA_AKSEN_LIST,
  pathLandingPublik,
} from "@/lib/landing-madrasah";
import {
  ajukanLanding,
  lepasAsetLanding,
  pilihAsetLanding,
  setujuiLanding,
  simpanDrafLanding,
  tolakLanding,
  turunkanLanding,
  unggahAsetLanding,
} from "@/app/actions/landing";
import { ThumbnailBerkas } from "@/components/berkas-ui";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  StatusBadge,
  SuccessBanner,
} from "@/components/ui";

export default async function LandingAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH"]);
  await requireFitur(session.madrasahId, "LANDING_PAGE_MADRASAH");
  const params = await searchParams;
  const madrasahId = session.madrasahId;
  const isAdmin = session.role === "ADMIN_MADRASAH" && !session.aksesBantuanId;
  const isKepala =
    session.role === "KEPALA_MADRASAH" && !session.aksesBantuanId;

  const [madrasah, landing, uploadAktif, gambarList] = await Promise.all([
    prisma.madrasah.findUnique({
      where: { id: madrasahId },
      select: { nama: true, slug: true },
    }),
    prisma.landingMadrasah.findUnique({
      where: { madrasahId },
      include: {
        logoBerkas: true,
        heroBerkas: true,
        galeri: {
          orderBy: { urutan: "asc" },
          include: { berkas: true },
        },
        diajukanOleh: { select: { nama: true } },
        disetujuiOleh: { select: { nama: true } },
      },
    }),
    tenantPunyaFitur(madrasahId, "UPLOAD_BERKAS"),
    prisma.berkas.findMany({
      where: {
        madrasahId,
        deletedAt: null,
        mimeType: { startsWith: "image/" },
        kategori: { in: ["LOGO", "HERO", "GALERI"] },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);

  const status = landing?.status ?? "DRAF";
  const pathPublik = madrasah ? pathLandingPublik(madrasah.slug) : "#";

  const formAset = (
    jenis: "logo" | "hero" | "galeri",
    label: string,
    keteranganPlaceholder: string,
  ) => (
    <div className="space-y-3 rounded-2xl border border-emerald-900/[0.07] bg-emerald-50/40 p-3.5">
      <h3 className="text-sm font-bold text-emerald-950">{label}</h3>
      {uploadAktif ? (
        <form action={unggahAsetLanding} className="space-y-2.5">
          <input type="hidden" name="jenis" value={jenis} />
          <input
            name="berkas"
            type="file"
            required
            accept="image/jpeg,image/png,image/webp"
            aria-label={`Unggah ${label}`}
            className="block w-full min-h-11 rounded-xl border border-slate-300/90 bg-white px-3 py-2 text-base sm:text-sm text-slate-800 file:mr-3 file:min-h-9 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white"
          />
          <input
            name="keterangan"
            className={inputClass}
            placeholder={keteranganPlaceholder}
          />
          <button type="submit" className={buttonClass}>
            Unggah & Pasang
          </button>
        </form>
      ) : (
        <p className="text-sm text-slate-600">
          Fitur Upload Berkas & Foto belum aktif, jadi gambar belum dapat
          diunggah. Landing tetap tampil dengan placeholder grafis.
        </p>
      )}
      {gambarList.length > 0 ? (
        <form action={pilihAsetLanding} className="flex flex-wrap gap-2">
          <input type="hidden" name="jenis" value={jenis} />
          <select
            name="berkasId"
            required
            className={`${inputClass} min-w-0 flex-1`}
            defaultValue=""
            aria-label={`Pilih berkas untuk ${label}`}
          >
            <option value="">— Pilih dari berkas yang ada —</option>
            {gambarList.map((b) => (
              <option key={b.id} value={b.id}>
                {b.namaAsli}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center rounded-xl border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
          >
            Pasang
          </button>
        </form>
      ) : null}
    </div>
  );

  return (
    <div>
      <PageTitle
        title="Landing Page Sekolah/Madrasah"
        description="Halaman publik profil sekolah/madrasah dengan tombol PPDB. Admin mengedit draf (termasuk pilihan template premium, logo, warna, foto, dan isi) lalu mengajukan; Kepala Sekolah/Madrasah menyetujui publikasi. Operator platform tidak mengubah isi halaman ini."
      />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />

      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge>{STATUS_LANDING_LABEL[status]}</StatusBadge>
          <p className="min-w-0 flex-1 text-sm text-slate-600">
            Alamat publik:{" "}
            <span className="font-mono font-semibold text-emerald-900 select-text [overflow-wrap:anywhere]">
              {pathPublik}
            </span>
            {status === "TERBIT" ? (
              <>
                {" · "}
                <Link
                  href={pathPublik}
                  className="font-semibold text-emerald-800 underline"
                >
                  Buka halaman publik
                </Link>
              </>
            ) : (
              " · belum tampil untuk publik sampai disetujui Kepala."
            )}
          </p>
        </div>
        {landing?.catatanPenolakan ? (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 select-text">
            Catatan penolakan Kepala: {landing.catatanPenolakan}
          </p>
        ) : null}
        {landing?.diajukanOleh && status === "MENUNGGU_PERSETUJUAN" ? (
          <p className="mt-2 text-sm text-slate-600">
            Diajukan oleh {landing.diajukanOleh.nama}. Menunggu persetujuan
            Kepala Madrasah.
          </p>
        ) : null}
        {landing?.disetujuiOleh && status === "TERBIT" ? (
          <p className="mt-2 text-sm text-slate-600">
            Disetujui oleh {landing.disetujuiOleh.nama}.
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          {isAdmin && status === "DRAF" ? (
            <form action={ajukanLanding}>
              <button type="submit" className={buttonClass}>
                Ajukan ke Kepala Madrasah
              </button>
            </form>
          ) : null}
          {isKepala && status === "MENUNGGU_PERSETUJUAN" ? (
            <>
              <form action={setujuiLanding}>
                <button type="submit" className={buttonClass}>
                  Setujui & Terbitkan
                </button>
              </form>
              <details className="min-w-0">
                <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-xl border border-red-200 bg-red-50/60 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 [&::-webkit-details-marker]:hidden">
                  Tolak Pengajuan
                </summary>
                <form
                  action={tolakLanding}
                  className="animate-naik mt-2 w-[min(20rem,calc(100vw-3rem))] space-y-2.5 rounded-2xl border border-red-100 bg-red-50/80 p-3.5 shadow-lg"
                >
                  <Field label="Catatan untuk Admin">
                    <textarea
                      name="catatanPenolakan"
                      rows={3}
                      className={inputClass}
                      placeholder="mis. perbaiki alamat dan kontak dulu"
                    />
                  </Field>
                  <button
                    type="submit"
                    className="min-h-11 w-full rounded-lg bg-gradient-to-br from-red-600 to-red-800 px-3 py-2 text-sm font-semibold text-white shadow transition hover:brightness-110"
                  >
                    Ya, Tolak
                  </button>
                </form>
              </details>
            </>
          ) : null}
          {(isAdmin || isKepala) && status === "TERBIT" ? (
            <form action={turunkanLanding}>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 transition hover:bg-amber-100"
              >
                Turunkan dari Publik
              </button>
            </form>
          ) : null}
        </div>
        {isKepala && status === "DRAF" ? (
          <p className="mt-3 text-sm text-slate-600">
            Anda masuk sebagai Kepala Madrasah. Isi landing diedit Admin
            Madrasah lalu diajukan ke Anda untuk disetujui.
          </p>
        ) : null}
        {session.aksesBantuanId ? (
          <p className="mt-3 text-sm text-slate-600">
            Operator bantuan hanya dapat melihat halaman ini; isi landing
            hanya diubah Admin/Kepala madrasah.
          </p>
        ) : null}
      </Card>

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-[1fr_380px]">
        <Card className="self-start">
          <h2 className="mb-4 font-semibold text-emerald-950">Isi Landing</h2>
          {isAdmin ? (
            <form action={simpanDrafLanding} className="space-y-4">
              <Field label="Warna Aksen">
                <select
                  name="warnaAksen"
                  className={inputClass}
                  defaultValue={landing?.warnaAksen ?? "EMERALD"}
                >
                  {WARNA_AKSEN_LIST.map((w) => (
                    <option key={w.kode} value={w.kode}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Template Landing">
                <select
                  name="template"
                  className={inputClass}
                  defaultValue={landing?.template ?? "STANDAR"}
                >
                  {TEMPLATE_LANDING_LIST.map((t) => (
                    <option key={t.kode} value={t.kode}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-xs leading-5 text-slate-500">
                  Premium memakai tampilan Modern Sekolah/Madrasah seperti
                  landing platform; logo, warna, foto, dan isi di bawah
                  tetap dapat dikustom admin.
                </span>
              </Field>
              <Field label="Sambutan Kepala Sekolah/Madrasah">
                <textarea
                  name="sambutanKepala"
                  rows={4}
                  className={inputClass}
                  defaultValue={landing?.sambutanKepala ?? ""}
                />
              </Field>
              <Field label="Nama Kepala Sekolah/Madrasah">
                <input
                  name="namaKepala"
                  className={inputClass}
                  defaultValue={landing?.namaKepala ?? ""}
                />
              </Field>
              <Field label="Profil Sekolah/Madrasah">
                <textarea
                  name="profil"
                  rows={4}
                  className={inputClass}
                  defaultValue={landing?.profil ?? ""}
                />
              </Field>
              <Field label="Visi">
                <textarea
                  name="visi"
                  rows={2}
                  className={inputClass}
                  defaultValue={landing?.visi ?? ""}
                />
              </Field>
              <Field label="Misi (satu butir per baris)">
                <textarea
                  name="misi"
                  rows={4}
                  className={inputClass}
                  defaultValue={landing?.misi ?? ""}
                />
              </Field>
              <Field label="Program Unggulan (satu butir per baris)">
                <textarea
                  name="program"
                  rows={4}
                  className={inputClass}
                  defaultValue={landing?.program ?? ""}
                />
              </Field>
              <Field label="Fasilitas (satu butir per baris)">
                <textarea
                  name="fasilitas"
                  rows={4}
                  className={inputClass}
                  defaultValue={landing?.fasilitas ?? ""}
                />
              </Field>
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Kontak (telepon/WhatsApp/email)">
                  <input
                    name="kontak"
                    className={inputClass}
                    defaultValue={landing?.kontak ?? ""}
                  />
                </Field>
                <Field label="Alamat">
                  <input
                    name="alamat"
                    className={inputClass}
                    defaultValue={landing?.alamat ?? ""}
                  />
                </Field>
              </div>
              <Field label="Tautan Peta (https, opsional)">
                <input
                  name="tautanPeta"
                  type="url"
                  className={inputClass}
                  placeholder="https://maps.google.com/..."
                  defaultValue={landing?.tautanPeta ?? ""}
                />
              </Field>
              <Field label="Berita / Pengumuman Publik — Judul">
                <input
                  name="beritaJudul"
                  className={inputClass}
                  defaultValue={landing?.beritaJudul ?? ""}
                />
              </Field>
              <Field label="Berita / Pengumuman Publik — Isi">
                <textarea
                  name="beritaIsi"
                  rows={3}
                  className={inputClass}
                  defaultValue={landing?.beritaIsi ?? ""}
                />
              </Field>
              <button type="submit" className={buttonClass}>
                Simpan Draf
              </button>
              {status !== "DRAF" ? (
                <p className="text-xs leading-5 text-slate-500">
                  Menyimpan perubahan saat status{" "}
                  {STATUS_LANDING_LABEL[status].toLowerCase()} akan
                  mengembalikan landing menjadi draf; halaman publik tertutup
                  sampai diajukan dan disetujui Kepala lagi.
                </p>
              ) : null}
            </form>
          ) : (
            <dl className="grid gap-3 text-sm">
              {(
                [
                  ["Sambutan Kepala", landing?.sambutanKepala],
                  ["Nama Kepala", landing?.namaKepala],
                  ["Profil", landing?.profil],
                  ["Visi", landing?.visi],
                  ["Misi", landing?.misi],
                  ["Program", landing?.program],
                  ["Fasilitas", landing?.fasilitas],
                  ["Kontak", landing?.kontak],
                  ["Alamat", landing?.alamat],
                  ["Berita", landing?.beritaJudul],
                ] as Array<[string, string | null | undefined]>
              ).map(([label, nilai]) => (
                <div key={label}>
                  <dt className="font-semibold text-slate-500">{label}</dt>
                  <dd className="whitespace-pre-line text-slate-800">
                    {nilai || "—"}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Card>

        <div className="space-y-4 sm:space-y-6">
          <Card>
            <h2 className="mb-4 font-semibold text-emerald-950">
              Logo, Hero & Galeri
            </h2>
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-700">
                  Logo saat ini
                </p>
                {landing?.logoBerkas ? (
                  <div className="flex items-center gap-3">
                    <ThumbnailBerkas berkas={landing.logoBerkas} className="h-16 w-16" />
                    {isAdmin ? (
                      <form action={lepasAsetLanding}>
                        <input type="hidden" name="jenis" value="logo" />
                        <button
                          type="submit"
                          className="inline-flex min-h-11 items-center rounded-lg border border-red-200 bg-red-50/60 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 sm:min-h-0 sm:text-xs"
                        >
                          Lepas Logo
                        </button>
                      </form>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    Belum ada logo; tampil monogram nama madrasah.
                  </p>
                )}
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-700">
                  Foto hero saat ini
                </p>
                {landing?.heroBerkas ? (
                  <div className="space-y-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/berkas/${landing.heroBerkas.id}`}
                      alt="Foto hero landing"
                      className="aspect-video w-full rounded-2xl border border-emerald-900/10 object-cover"
                    />
                    {isAdmin ? (
                      <form action={lepasAsetLanding}>
                        <input type="hidden" name="jenis" value="hero" />
                        <button
                          type="submit"
                          className="inline-flex min-h-11 items-center rounded-lg border border-red-200 bg-red-50/60 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 sm:min-h-0 sm:text-xs"
                        >
                          Lepas Foto Hero
                        </button>
                      </form>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    Belum ada foto hero; tampil placeholder grafis warna
                    aksen.
                  </p>
                )}
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold text-slate-700">
                  Galeri ({landing?.galeri.length ?? 0} foto)
                </p>
                {landing && landing.galeri.length > 0 ? (
                  <ul className="grid grid-cols-3 gap-2">
                    {landing.galeri.map((g) => (
                      <li key={g.id} className="space-y-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/berkas/${g.berkas.id}`}
                          alt={g.keterangan ?? g.berkas.namaAman}
                          loading="lazy"
                          className="aspect-square w-full rounded-xl border border-emerald-900/10 object-cover"
                        />
                        {isAdmin ? (
                          <form action={lepasAsetLanding}>
                            <input type="hidden" name="jenis" value="galeri" />
                            <input
                              type="hidden"
                              name="berkasId"
                              value={g.berkas.id}
                            />
                            <button
                              type="submit"
                              className="min-h-11 w-full rounded-lg border border-red-200 bg-red-50/60 px-2 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 sm:min-h-0"
                            >
                              Lepas
                            </button>
                          </form>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">
                    Belum ada foto galeri; tampil placeholder grafis.
                  </p>
                )}
              </div>
              {isAdmin ? (
                <>
                  {formAset("logo", "Pasang Logo", "Keterangan logo (opsional)")}
                  {formAset("hero", "Pasang Foto Hero", "Keterangan foto hero (opsional)")}
                  {formAset("galeri", "Tambah Foto Galeri", "Keterangan foto (opsional)")}
                </>
              ) : null}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
