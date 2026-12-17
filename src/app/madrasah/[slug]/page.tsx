import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { tenantPunyaFitur } from "@/lib/fitur";
import {
  daftarBaris,
  landingTampilPublik,
  templateLandingDariKode,
  warnaAksenDariKode,
} from "@/lib/landing-madrasah";
import { tenantAdalahMadrasah } from "@/lib/jenjang";

// Landing page publik per madrasah: /madrasah/<slug>.
// Hanya tampil bila entitlement LANDING_PAGE_MADRASAH aktif, status
// TERBIT (disetujui Kepala Madrasah), dan langganan tidak nonaktif.
// Subdomain <slug>.sim-madrasah.my.id belum aktif; resolusi host
// disiapkan di slugDariHost() untuk tahap domain berikutnya.

async function ambilLandingPublik(slug: string) {
  const madrasah = await prisma.madrasah.findFirst({
    where: { slug, deletedAt: null },
    select: {
      id: true,
      nama: true,
      slug: true,
      alamat: true,
      telepon: true,
      email: true,
      statusLangganan: true,
      hapusDimintaAt: true,
    },
  });
  if (!madrasah) return null;
  const [entitlementAktif, landing, jenjangAktif, tingkatList] =
    await Promise.all([
      tenantPunyaFitur(madrasah.id, "LANDING_PAGE_MADRASAH"),
      prisma.landingMadrasah.findUnique({
        where: { madrasahId: madrasah.id },
        include: {
          logoBerkas: { select: { id: true, visibilitas: true, deletedAt: true } },
          heroBerkas: { select: { id: true, visibilitas: true, deletedAt: true } },
          galeri: {
            orderBy: { urutan: "asc" },
            include: {
              berkas: {
                select: { id: true, visibilitas: true, deletedAt: true, keterangan: true },
              },
            },
          },
        },
      }),
      prisma.jenjang.findMany({
        where: { madrasahId: madrasah.id, deletedAt: null, isAktif: true },
        orderBy: { urutan: "asc" },
        select: { kode: true, nama: true },
      }),
      prisma.tingkat.findMany({
        where: {
          madrasahId: madrasah.id,
          deletedAt: null,
          jenjang: { isAktif: true, deletedAt: null },
        },
        orderBy: { urutan: "asc" },
        select: { nama: true, urutan: true },
      }),
    ]);
  if (
    !landing ||
    !landingTampilPublik({
      entitlementAktif,
      status: landing.status,
      langgananNonaktif: madrasah.statusLangganan === "NONAKTIF",
      penghapusanDiminta: Boolean(madrasah.hapusDimintaAt),
    })
  ) {
    return null;
  }
  return { madrasah, landing, jenjangAktif, tingkatList };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await ambilLandingPublik(slug);
  if (!data) return { title: "Sekolah/Madrasah tidak ditemukan — SIM Sekolah" };
  return {
    title: `${data.madrasah.nama} — Profil Sekolah/Madrasah`,
    description:
      data.landing.profil?.slice(0, 160) ??
      `Profil ${data.madrasah.nama}, program, fasilitas, dan pendaftaran PPDB.`,
  };
}

function inisial(nama: string): string {
  return nama
    .replace(/^madrasah\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((k) => k[0]?.toUpperCase() ?? "")
    .join("");
}

export default async function LandingPublikPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await ambilLandingPublik(slug);
  if (!data) notFound();
  const { madrasah, landing, jenjangAktif, tingkatList } = data;
  const warna = warnaAksenDariKode(landing.warnaAksen);
  const premium = templateLandingDariKode(landing.template) === "PREMIUM";
  const isMadrasah = tenantAdalahMadrasah(jenjangAktif.map((j) => j.kode));
  const satuan = isMadrasah ? "madrasah" : "sekolah";
  const satuanJudul = isMadrasah ? "Madrasah" : "Sekolah";
  const brand = isMadrasah ? "SIM Madrasah" : "SIM Sekolah";

  const logo =
    landing.logoBerkas &&
    landing.logoBerkas.visibilitas === "PUBLIK" &&
    !landing.logoBerkas.deletedAt
      ? landing.logoBerkas
      : null;
  const hero =
    landing.heroBerkas &&
    landing.heroBerkas.visibilitas === "PUBLIK" &&
    !landing.heroBerkas.deletedAt
      ? landing.heroBerkas
      : null;
  const galeri = landing.galeri.filter(
    (g) => g.berkas.visibilitas === "PUBLIK" && !g.berkas.deletedAt,
  );
  const misi = daftarBaris(landing.misi);
  const program = daftarBaris(landing.program);
  const fasilitas = daftarBaris(landing.fasilitas);
  const alamat = landing.alamat ?? madrasah.alamat;
  const kontak =
    landing.kontak ??
    [madrasah.telepon, madrasah.email].filter(Boolean).join(" · ") ??
    null;
  const rentangKelas =
    tingkatList.length > 0
      ? `Kelas ${tingkatList[0].nama}–${tingkatList[tingkatList.length - 1].nama}`
      : null;

  const judulSeksi = (teks: string) => (
    <div className="mb-5">
      <h2
        className="font-serif text-2xl font-semibold tracking-[-0.01em] sm:text-3xl"
        style={{ color: warna.gelap }}
      >
        {teks}
      </h2>
      <span
        aria-hidden="true"
        className="mt-2 block h-1 w-14 rounded-full"
        style={{ background: `linear-gradient(90deg, ${warna.aksen}, ${warna.utama})` }}
      />
    </div>
  );

  return (
    <main className={`min-h-screen text-slate-900 ${premium ? "bg-[#fffdf7]" : "bg-[#f7f5ee]"}`}>
      {/* Hero */}
      <header
        className="relative overflow-hidden text-white"
        style={{
          background: `linear-gradient(135deg, ${warna.gelap} 0%, ${warna.utama} 62%, ${warna.gelap} 130%)`,
        }}
      >
        {hero ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/berkas/${hero.id}`}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-35"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background: `linear-gradient(90deg, ${warna.gelap}f2 0%, ${warna.gelap}99 55%, transparent 100%)`,
              }}
            />
          </>
        ) : (
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full text-white/[0.07]"
          >
            <defs>
              <pattern id="pola-landing" width="84" height="84" patternUnits="userSpaceOnUse">
                <g fill="none" stroke="currentColor" strokeWidth="1">
                  <rect x="26" y="26" width="32" height="32" />
                  <rect x="26" y="26" width="32" height="32" transform="rotate(45 42 42)" />
                  <circle cx="42" cy="42" r="5" />
                </g>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#pola-landing)" />
          </svg>
        )}
        <div className="relative mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-center gap-4">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/berkas/${logo.id}`}
                alt={`Logo ${madrasah.nama}`}
                className="h-16 w-16 rounded-b-3xl rounded-t-xl bg-white object-contain p-1.5 shadow-lg ring-1 ring-white/40 sm:h-20 sm:w-20"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-16 w-16 items-center justify-center rounded-b-3xl rounded-t-xl font-serif text-xl font-bold shadow-lg ring-1 ring-white/40 sm:h-20 sm:w-20 sm:text-2xl"
                style={{ background: warna.aksen, color: warna.gelap }}
              >
                {inisial(madrasah.nama)}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/75">
                {jenjangAktif.map((j) => j.nama).join(" · ") || satuanJudul}
                {premium ? " · Template Premium" : ""}
                {rentangKelas ? ` · ${rentangKelas}` : ""}
              </p>
              <h1 className="mt-1 font-serif text-3xl font-semibold leading-[1.12] tracking-[-0.01em] sm:text-5xl">
                {madrasah.nama}
              </h1>
            </div>
          </div>
          {landing.visi ? (
            <p className="mt-6 max-w-3xl text-base leading-7 text-white/90 sm:text-lg sm:leading-8">
              {landing.visi}
            </p>
          ) : null}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={`/ppdb/${madrasah.slug}`}
              className="inline-flex min-h-12 items-center rounded-xl px-6 py-3 text-base font-bold shadow-lg transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-white"
              style={{ background: warna.aksen, color: warna.gelap }}
            >
              Daftar PPDB
            </Link>
            <a
              href="#profil"
              className="inline-flex min-h-12 items-center rounded-xl border border-white/40 bg-white/10 px-6 py-3 text-base font-semibold text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
            >
              Kenali {satuanJudul} Kami
            </a>
          </div>
        </div>
      </header>

      {premium ? (
        <section className="relative z-10 mx-auto -mt-8 w-full max-w-6xl px-4 sm:px-6" aria-label="Ringkasan">
          <dl className="grid grid-cols-2 gap-3 rounded-3xl bg-white p-4 shadow-xl ring-1 ring-slate-900/10 sm:grid-cols-4 sm:p-6">
            {[
              [String(jenjangAktif.length || 1), "Jenjang Aktif"],
              [String(tingkatList.length || 0), "Tingkat Kelas"],
              [String(program.length || 0), "Program Unggulan"],
              ["PPDB", "Pendaftaran Online"],
            ].map(([nilai, label]) => (
              <div key={label} className="text-center">
                <dt className="order-2 mt-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="font-serif text-3xl font-semibold" style={{ color: warna.gelap }}>{nilai}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <div className="mx-auto w-full max-w-6xl space-y-12 px-4 py-10 sm:px-6 sm:py-14">
        {landing.beritaJudul ? (
          <section
            className="rounded-3xl border p-5 shadow-sm sm:p-7"
            style={{ background: warna.lembut, borderColor: `${warna.utama}33` }}
          >
            <p
              className="text-xs font-bold uppercase tracking-[0.16em]"
              style={{ color: warna.utama }}
            >
              Berita & Pengumuman
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold" style={{ color: warna.gelap }}>
              {landing.beritaJudul}
            </h2>
            {landing.beritaIsi ? (
              <p className="mt-2 whitespace-pre-line leading-7 text-slate-700">
                {landing.beritaIsi}
              </p>
            ) : null}
          </section>
        ) : null}

        {landing.sambutanKepala ? (
          <section>
            {judulSeksi(`Sambutan Kepala ${satuanJudul}`)}
            <blockquote className="max-w-3xl whitespace-pre-line text-base leading-8 text-slate-700 sm:text-lg">
              {landing.sambutanKepala}
            </blockquote>
            {landing.namaKepala ? (
              <p className="mt-3 font-semibold" style={{ color: warna.utama }}>
                {landing.namaKepala}
                <span className="block text-sm font-normal text-slate-500">
                  Kepala {madrasah.nama}
                </span>
              </p>
            ) : null}
          </section>
        ) : null}

        {landing.profil ? (
          <section id="profil">
            {judulSeksi(`Profil ${satuanJudul}`)}
            <p className="max-w-3xl whitespace-pre-line leading-8 text-slate-700">
              {landing.profil}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {jenjangAktif.map((j) => (
                <span
                  key={j.kode}
                  className="rounded-full px-3 py-1.5 text-sm font-semibold ring-1"
                  style={{
                    background: warna.lembut,
                    color: warna.utama,
                    boxShadow: `inset 0 0 0 1px ${warna.utama}40`,
                  }}
                >
                  {j.kode} — {j.nama}
                </span>
              ))}
              {rentangKelas ? (
                <span
                  className="rounded-full px-3 py-1.5 text-sm font-semibold ring-1"
                  style={{ background: warna.lembut, color: warna.utama }}
                >
                  {rentangKelas}
                </span>
              ) : null}
            </div>
          </section>
        ) : null}

        {misi.length > 0 ? (
          <section>
            {judulSeksi("Misi Kami")}
            <ul className="grid max-w-4xl gap-3 sm:grid-cols-2">
              {misi.map((m) => (
                <li
                  key={m}
                  className="flex gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-emerald-900/[0.06]"
                >
                  <span
                    aria-hidden="true"
                    className="mt-1 h-2.5 w-2.5 shrink-0 rotate-45 rounded-[3px]"
                    style={{ background: warna.aksen }}
                  />
                  <span className="leading-7 text-slate-700">{m}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {program.length > 0 ? (
          <section>
            {judulSeksi("Program Unggulan")}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {program.map((p, i) => (
                <article
                  key={p}
                  className="rounded-3xl p-5 text-white shadow-sm"
                  style={{
                    background:
                      i % 3 === 1
                        ? `linear-gradient(140deg, ${warna.utama}, ${warna.gelap})`
                        : `linear-gradient(140deg, ${warna.gelap}, ${warna.utama})`,
                  }}
                >
                  <p className="font-serif text-lg font-semibold leading-snug">
                    {p}
                  </p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {fasilitas.length > 0 ? (
          <section>
            {judulSeksi("Fasilitas")}
            <ul className="flex max-w-4xl flex-wrap gap-2">
              {fasilitas.map((f) => (
                <li
                  key={f}
                  className="rounded-full bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-emerald-900/[0.08]"
                >
                  {f}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section>
          {judulSeksi("Galeri")}
          {galeri.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {galeri.map((g) => (
                <figure key={g.id} className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-emerald-900/[0.06]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/berkas/${g.berkas.id}`}
                    alt={g.keterangan ?? g.berkas.keterangan ?? `Galeri ${madrasah.nama}`}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  {g.keterangan || g.berkas.keterangan ? (
                    <figcaption className="px-3.5 py-2.5 text-sm text-slate-600">
                      {g.keterangan ?? g.berkas.keterangan}
                    </figcaption>
                  ) : null}
                </figure>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-hidden="true">
              {[warna.utama, warna.aksen, warna.gelap, warna.utama].map(
                (c, i) => (
                  <div
                    key={i}
                    className="relative aspect-[4/3] overflow-hidden rounded-3xl"
                    style={{
                      background: `linear-gradient(140deg, ${c}, ${warna.gelap})`,
                    }}
                  >
                    <svg className="absolute inset-0 h-full w-full text-white/15">
                      <defs>
                        <pattern
                          id={`pola-galeri-${i}`}
                          width="56"
                          height="56"
                          patternUnits="userSpaceOnUse"
                        >
                          <g fill="none" stroke="currentColor">
                            <rect x="16" y="16" width="24" height="24" />
                            <rect x="16" y="16" width="24" height="24" transform="rotate(45 28 28)" />
                          </g>
                        </pattern>
                      </defs>
                      <rect width="100%" height="100%" fill={`url(#pola-galeri-${i})`} />
                    </svg>
                  </div>
                ),
              )}
            </div>
          )}
        </section>

        <section
          className="rounded-3xl p-6 text-white shadow-md sm:p-8"
          style={{
            background: `linear-gradient(135deg, ${warna.gelap}, ${warna.utama})`,
          }}
        >
          <h2 className="font-serif text-2xl font-semibold sm:text-3xl">
            Pendaftaran Peserta Didik Baru
          </h2>
          <p className="mt-2 max-w-2xl leading-7 text-white/85">
            Daftarkan putra-putri Anda di {madrasah.nama}
            {rentangKelas ? ` (${rentangKelas.toLowerCase()})` : ""} melalui
            formulir PPDB online. Tim kami akan menghubungi Anda untuk
            verifikasi berkas.
          </p>
          <Link
            href={`/ppdb/${madrasah.slug}`}
            className="mt-5 inline-flex min-h-12 items-center rounded-xl px-6 py-3 text-base font-bold shadow-lg transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-white"
            style={{ background: warna.aksen, color: warna.gelap }}
          >
            Daftar PPDB Sekarang
          </Link>
        </section>

        {(alamat || kontak || landing.tautanPeta) && (
          <section>
            {judulSeksi("Kontak & Lokasi")}
            <div className="grid gap-3 sm:grid-cols-2">
              {alamat ? (
                <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-emerald-900/[0.06]">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                    Alamat
                  </h3>
                  <p className="mt-1.5 leading-7 text-slate-700">{alamat}</p>
                  {landing.tautanPeta ? (
                    <a
                      href={landing.tautanPeta}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex min-h-11 items-center font-semibold underline sm:min-h-0"
                      style={{ color: warna.utama }}
                    >
                      Buka di peta
                    </a>
                  ) : null}
                </div>
              ) : null}
              {kontak ? (
                <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-emerald-900/[0.06]">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                    Kontak
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line leading-7 text-slate-700 select-text">
                    {kontak}
                  </p>
                </div>
              ) : null}
            </div>
          </section>
        )}
      </div>

      <footer
        className="px-4 py-8 text-center text-sm text-white/80"
        style={{ background: warna.gelap }}
      >
        <p className="font-serif text-base font-semibold text-white">
          {madrasah.nama}
        </p>
        {alamat ? <p className="mt-1">{alamat}</p> : null}
        <p className="mt-3 text-white/60">
          Halaman ini dikelola {satuan} melalui{" "}
          <Link href="/" className="font-semibold text-white/85 underline">
            {brand}
          </Link>
          .
        </p>
      </footer>
    </main>
  );
}
