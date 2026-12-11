import Image from "next/image";
import Link from "next/link";

const FOTO = {
  hero: "https://images.pexels.com/photos/35865722/pexels-photo-35865722.jpeg?auto=compress&cs=tinysrgb&w=1600",
  sambutan:
    "https://images.pexels.com/photos/17502790/pexels-photo-17502790.jpeg?auto=compress&cs=tinysrgb&w=1200",
  akademik:
    "https://images.pexels.com/photos/32719719/pexels-photo-32719719.jpeg?auto=compress&cs=tinysrgb&w=800",
  kelas:
    "https://images.pexels.com/photos/35865693/pexels-photo-35865693.jpeg?auto=compress&cs=tinysrgb&w=800",
  perpustakaan:
    "https://images.pexels.com/photos/12719336/pexels-photo-12719336.jpeg?auto=compress&cs=tinysrgb&w=800",
  tahfidz:
    "https://images.pexels.com/photos/34400688/pexels-photo-34400688.jpeg?auto=compress&cs=tinysrgb&w=800",
  digital:
    "https://images.pexels.com/photos/35865718/pexels-photo-35865718.jpeg?auto=compress&cs=tinysrgb&w=800",
};

const GALERI = [
  {
    id: 19954774,
    alt: "Foto ilustrasi siswa belajar bersama di kelas",
  },
  {
    id: 12719295,
    alt: "Foto ilustrasi kegiatan belajar siswa madrasah",
  },
  {
    id: 12719308,
    alt: "Foto ilustrasi siswa membaca dan belajar",
  },
  {
    id: 12719300,
    alt: "Foto ilustrasi suasana kegiatan di lingkungan pendidikan Islam",
  },
  {
    id: 12719334,
    alt: "Foto ilustrasi gedung dan lingkungan madrasah",
  },
];

const FITUR_STRIP = [
  {
    ikon: "📝",
    judul: "PPDB Online",
    teks: "Pendaftaran calon siswa lewat tautan publik madrasah",
  },
  {
    ikon: "🗓️",
    judul: "Absensi & Jadwal",
    teks: "Jadwal pelajaran, absensi siswa dan guru, jurnal mengajar",
  },
  {
    ikon: "🏅",
    judul: "Nilai & Rapor",
    teks: "Komponen nilai, KKM, rekap, peringkat, dan rapor cetak",
  },
  {
    ikon: "💳",
    judul: "Keuangan/SPP",
    teks: "Tagihan massal, pembayaran, kwitansi, dan kas madrasah",
  },
  {
    ikon: "📚",
    judul: "Perpustakaan",
    teks: "Katalog buku, peminjaman, pengembalian, dan denda",
  },
];

const MODUL = [
  {
    ikon: "🎓",
    judul: "Akademik & Jadwal",
    teks: "Data siswa dan guru, rombel, mata pelajaran, jadwal tanpa bentrok, absensi, jurnal mengajar, dan kalender madrasah.",
  },
  {
    ikon: "📖",
    judul: "Penilaian & Rapor",
    teks: "Komponen nilai berbobot, KKM per mata pelajaran, rekap nilai dan peringkat, sikap, ekstrakurikuler, serta rapor siap cetak.",
  },
  {
    ikon: "🧾",
    judul: "Keuangan & SPP",
    teks: "Jenis tagihan, tagihan massal per rombel, pembayaran sebagian atau lunas, kwitansi berterbilang, tunggakan, dan laporan kas.",
  },
  {
    ikon: "🗂️",
    judul: "PPDB & Persuratan",
    teks: "Gelombang dan seleksi PPDB, verifikasi berkas, penerimaan menjadi data siswa, inventaris aset, dan surat masuk/keluar bernomor otomatis.",
  },
];

const FASILITAS = [
  {
    foto: FOTO.kelas,
    judul: "Ruang Kelas",
    teks: "Rombel, jadwal, dan absensi setiap kelas terpantau rapi dari satu dashboard.",
    alt: "Foto ilustrasi ruang kelas madrasah",
  },
  {
    foto: FOTO.perpustakaan,
    judul: "Perpustakaan",
    teks: "Katalog, stok eksemplar, sirkulasi peminjaman, dan denda keterlambatan tercatat otomatis.",
    alt: "Foto ilustrasi perpustakaan madrasah",
  },
  {
    foto: FOTO.tahfidz,
    judul: "Tahfidz & Masjid",
    teks: "Kegiatan keagamaan dan agenda madrasah terjadwal dalam kalender bersama.",
    alt: "Foto ilustrasi kegiatan tahfidz dan masjid",
  },
  {
    foto: FOTO.digital,
    judul: "Layanan Digital",
    teks: "PPDB publik, rapor cetak, dan kwitansi digital untuk wali murid dan tata usaha.",
    alt: "Foto ilustrasi layanan digital madrasah",
  },
];

const MENU = [
  { label: "Beranda", href: "#beranda" },
  { label: "Fitur", href: "#fitur" },
  { label: "Modul", href: "#modul" },
  { label: "Fasilitas", href: "#fasilitas" },
  { label: "Galeri", href: "#galeri" },
  { label: "Kontak", href: "#kontak" },
];

function Logo() {
  return (
    <span className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="flex h-11 w-10 shrink-0 items-start justify-center bg-emerald-900 pt-1.5 font-serif text-base font-bold tracking-wide text-amber-400 [clip-path:polygon(50%_0,100%_12%,100%_62%,50%_100%,0_62%,0_12%)]"
      >
        SM
      </span>
      <span className="leading-tight">
        <span className="block font-serif text-lg font-bold tracking-wide text-emerald-950 sm:text-xl">
          SIM MADRASAH
        </span>
        <span className="block text-[11px] font-medium tracking-[0.18em] text-amber-600 uppercase">
          RA · MI · MTs · MA/MAK
        </span>
      </span>
    </span>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-bold tracking-[0.22em] text-amber-600 uppercase">
      {children}
    </p>
  );
}

export default function Beranda() {
  const tahun = new Date().getFullYear();

  return (
    <div className="min-h-screen overflow-x-clip bg-[#fffdf7] font-sans text-slate-700">
      {/* 1. Topbar */}
      <div className="bg-emerald-950 text-emerald-50">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2 text-xs sm:px-6 sm:text-sm">
          <p className="font-medium">
            Sistem Informasi Manajemen Madrasah — RA · MI · MTs · MA/MAK
          </p>
          <nav aria-label="Akun" className="flex items-center gap-4">
            <Link href="/login" className="font-semibold hover:text-amber-300">
              Masuk
            </Link>
            <Link href="/daftar" className="font-semibold hover:text-amber-300">
              Daftar
            </Link>
          </nav>
        </div>
      </div>

      {/* 2. Navigasi */}
      <header className="sticky top-0 z-50 border-b border-emerald-900/10 bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="#beranda" aria-label="SIM Madrasah — Beranda">
            <Logo />
          </Link>
          <nav
            aria-label="Menu utama"
            className="hidden items-center gap-6 text-sm font-semibold text-emerald-950 lg:flex"
          >
            {MENU.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="border-b-2 border-transparent pb-0.5 transition hover:border-amber-500 hover:text-emerald-800"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <Link
            href="/daftar"
            className="shrink-0 rounded-md bg-amber-500 px-3 py-2.5 text-xs font-bold tracking-wide text-emerald-950 uppercase shadow-sm transition hover:bg-amber-400 sm:px-5 sm:text-sm"
          >
            Daftarkan Madrasah
          </Link>
        </div>
      </header>

      <main>
        {/* 3. Hero */}
        <section id="beranda" className="relative isolate">
          <div className="relative h-[540px] w-full sm:h-[600px] lg:h-[660px]">
            <Image
              src={FOTO.hero}
              alt="Foto ilustrasi gedung madrasah dan lingkungan belajar"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-emerald-950/90 via-emerald-950/65 to-emerald-950/10"
            />
            <div className="absolute inset-0 flex items-center">
              <div className="mx-auto w-full max-w-7xl px-4 pb-24 sm:px-6">
                <div className="max-w-2xl">
                  <p className="text-xs font-bold tracking-[0.28em] text-amber-400 uppercase">
                    Platform Manajemen Madrasah
                  </p>
                  <h1 className="mt-4 font-serif text-4xl leading-tight font-bold text-white sm:text-5xl lg:text-6xl">
                    Mengelola Madrasah, Membangun Generasi{" "}
                    <span className="text-amber-400">Qurani</span>
                  </h1>
                  <p className="mt-5 max-w-xl text-base leading-relaxed text-emerald-50/95 sm:text-lg">
                    Satu platform untuk semua jenjang RA, MI, MTs, dan MA/MAK.
                    Setiap madrasah memiliki akun dan datanya sendiri yang
                    terisolasi — dari PPDB, akademik, nilai, hingga keuangan.
                  </p>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Link
                      href="/daftar"
                      className="rounded-md bg-amber-500 px-6 py-3.5 text-sm font-bold tracking-wide text-emerald-950 uppercase shadow-lg transition hover:bg-amber-400"
                    >
                      Mulai Gratis — Daftarkan Madrasah
                    </Link>
                    <Link
                      href="#fitur"
                      className="rounded-md border-2 border-white/80 px-6 py-3.5 text-sm font-bold tracking-wide text-white uppercase transition hover:bg-white/10"
                    >
                      Lihat Fitur
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Strip fitur melayang */}
        <section id="fitur" className="relative z-10 scroll-mt-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="-mt-20 grid grid-cols-1 gap-4 rounded-2xl bg-white p-5 shadow-xl ring-1 ring-emerald-900/10 sm:grid-cols-2 sm:p-6 lg:grid-cols-5">
              {FITUR_STRIP.map((fitur) => (
                <div
                  key={fitur.judul}
                  className="flex gap-3 lg:flex-col lg:gap-2"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xl ring-1 ring-emerald-100"
                  >
                    {fitur.ikon}
                  </span>
                  <span>
                    <span className="block font-serif text-base font-bold text-emerald-950">
                      {fitur.judul}
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-slate-500">
                      {fitur.teks}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Sambutan */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="relative h-80 overflow-hidden rounded-2xl shadow-lg sm:h-[420px]">
              <Image
                src={FOTO.sambutan}
                alt="Foto ilustrasi siswa dan guru dalam kegiatan madrasah"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-emerald-950/60 to-transparent"
              />
            </div>
            <div>
              <Eyebrow>Selamat Datang</Eyebrow>
              <h2 className="mt-3 font-serif text-3xl font-bold text-emerald-950 sm:text-4xl">
                Selamat datang di SIM Madrasah
              </h2>
              <p className="mt-5 leading-relaxed">
                SIM Madrasah membantu kepala madrasah, guru, tata usaha, dan
                bendahara mengelola operasional madrasah secara tertib dan
                transparan. Data setiap madrasah terpisah dan aman dalam
                akunnya masing-masing, dengan peran pengguna yang jelas —
                admin, kepala madrasah, guru, tata usaha, bendahara, hingga
                pustakawan.
              </p>
              <p className="mt-4 leading-relaxed">
                Mulai dari pendaftaran peserta didik baru, jadwal dan
                absensi, penilaian dan rapor, keuangan SPP, perpustakaan,
                inventaris, sampai persuratan — semuanya dalam satu platform
                berbahasa Indonesia yang dapat diakses kapan saja.
              </p>
              <dl className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4">
                {[
                  ["5", "Jenjang"],
                  ["8+", "Modul"],
                  ["1", "Platform"],
                  ["24/7", "Akses"],
                ].map(([angka, label]) => (
                  <div key={label} className="flex flex-col">
                    <dd className="order-1 font-serif text-3xl font-bold text-emerald-900">
                      {angka}
                    </dd>
                    <dt className="order-2 mt-1 text-sm text-slate-500">
                      {label}
                    </dt>
                  </div>
                ))}
              </dl>
              <Link
                href="#modul"
                className="mt-9 inline-block rounded-md bg-emerald-900 px-6 py-3 text-sm font-bold tracking-wide text-white uppercase shadow transition hover:bg-emerald-800"
              >
                Pelajari Selengkapnya
              </Link>
            </div>
          </div>
        </section>

        {/* 6. Modul / akademik */}
        <section id="modul" className="scroll-mt-24 bg-[#faf6ec]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
            <Eyebrow>Modul</Eyebrow>
            <h2 className="mt-3 font-serif text-3xl font-bold text-emerald-950 sm:text-4xl">
              Jelajahi. Kelola. Tumbuh.
            </h2>
            <div className="mt-10 grid items-center gap-10 lg:grid-cols-[1fr_380px]">
              <div className="grid gap-5 sm:grid-cols-2">
                {MODUL.map((modul) => (
                  <article
                    key={modul.judul}
                    className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-emerald-900/10 transition hover:shadow-md"
                  >
                    <span aria-hidden="true" className="text-3xl">
                      {modul.ikon}
                    </span>
                    <h3 className="mt-4 font-serif text-xl font-bold text-emerald-950">
                      {modul.judul}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-500">
                      {modul.teks}
                    </p>
                  </article>
                ))}
              </div>
              <figure className="mx-auto w-full max-w-sm">
                <div className="relative aspect-square overflow-hidden rounded-full shadow-xl ring-8 ring-white">
                  <Image
                    src={FOTO.akademik}
                    alt="Foto ilustrasi siswa madrasah belajar bersama"
                    fill
                    sizes="(max-width: 1024px) 80vw, 380px"
                    className="object-cover"
                  />
                </div>
                <figcaption className="-mt-10 relative mx-auto w-4/5 rounded-xl bg-emerald-900 px-5 py-4 text-center shadow-lg">
                  <span className="block font-serif text-lg font-bold text-white italic">
                    Tumbuh Holistik
                  </span>
                  <span className="mt-0.5 block text-sm text-amber-300">
                    Ilmu · Akhlak · Prestasi
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* 7. Fasilitas */}
        <section
          id="fasilitas"
          className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6 lg:py-24"
        >
          <Eyebrow>Fasilitas & Layanan</Eyebrow>
          <h2 className="mt-3 font-serif text-3xl font-bold text-emerald-950 sm:text-4xl">
            Mendukung Setiap Ruang Madrasah
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FASILITAS.map((item) => (
              <article
                key={item.judul}
                className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-emerald-900/10 transition hover:shadow-md"
              >
                <div className="relative h-44">
                  <Image
                    src={item.foto}
                    alt={item.alt}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover"
                  />
                </div>
                <div className="p-5">
                  <h3 className="font-serif text-lg font-bold text-emerald-950">
                    {item.judul}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    {item.teks}
                  </p>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link
              href="#fitur"
              className="inline-block rounded-md border-2 border-emerald-900 px-6 py-3 text-sm font-bold tracking-wide text-emerald-900 uppercase transition hover:bg-emerald-900 hover:text-white"
            >
              Lihat Semua Fitur
            </Link>
          </div>
        </section>

        {/* 8. Galeri */}
        <section id="galeri" className="scroll-mt-24 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
            <Eyebrow>Galeri</Eyebrow>
            <h2 className="mt-3 font-serif text-3xl font-bold text-emerald-950 sm:text-4xl">
              Kehidupan Madrasah
            </h2>
            <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
              {GALERI.map((foto, i) => (
                <div
                  key={foto.id}
                  className={`relative overflow-hidden rounded-xl shadow-sm ${
                    i === GALERI.length - 1
                      ? "col-span-2 h-52 md:col-span-1 lg:col-span-1 lg:h-64"
                      : "h-52 lg:h-64"
                  }`}
                >
                  <Image
                    src={`https://images.pexels.com/photos/${foto.id}/pexels-photo-${foto.id}.jpeg?auto=compress&cs=tinysrgb&w=600`}
                    alt={foto.alt}
                    fill
                    sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
                    className="object-cover transition duration-300 hover:scale-105"
                  />
                </div>
              ))}
            </div>
            <div className="mt-10 text-center">
              <Link
                href="#ppdb"
                className="inline-block rounded-md border-2 border-emerald-900 px-6 py-3 text-sm font-bold tracking-wide text-emerald-900 uppercase transition hover:bg-emerald-900 hover:text-white"
              >
                Info PPDB Online
              </Link>
            </div>
          </div>
        </section>

        {/* 9. Banner PPDB */}
        <section id="ppdb" className="scroll-mt-24 px-4 pb-16 sm:px-6 lg:pb-24">
          <div className="mx-auto max-w-7xl rounded-2xl bg-emerald-900 px-6 py-10 shadow-xl sm:px-10 lg:px-14">
            <div className="flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold tracking-[0.22em] text-amber-400 uppercase">
                  Penerimaan Peserta Didik Baru
                </p>
                <h2 className="mt-3 font-serif text-3xl font-bold text-white sm:text-4xl">
                  PPDB Online untuk Tahun Ajaran Baru
                </h2>
                <p className="mt-4 leading-relaxed text-emerald-50/95">
                  Setiap madrasah yang terdaftar memperoleh tautan PPDB publik
                  sendiri, misalnya{" "}
                  <code className="rounded bg-emerald-950/70 px-2 py-0.5 font-mono text-sm text-amber-300">
                    /ppdb/nama-madrasah
                  </code>
                  . Calon wali murid mendaftar lewat tautan madrasah
                  tujuannya, lalu panitia memverifikasi berkas dan
                  mengumumkan hasil seleksi dari dashboard.
                </p>
              </div>
              <Link
                href="/daftar"
                className="shrink-0 rounded-md bg-amber-500 px-7 py-4 text-sm font-bold tracking-wide text-emerald-950 uppercase shadow-lg transition hover:bg-amber-400"
              >
                Daftarkan Madrasah Anda
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* 10. Footer */}
      <footer id="kontak" className="scroll-mt-24 bg-emerald-950 text-emerald-100">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-11 w-10 shrink-0 items-start justify-center bg-amber-500 pt-1.5 font-serif text-base font-bold tracking-wide text-emerald-950 [clip-path:polygon(50%_0,100%_12%,100%_62%,50%_100%,0_62%,0_12%)]"
              >
                SM
              </span>
              <span className="font-serif text-xl font-bold tracking-wide text-white">
                SIM MADRASAH
              </span>
            </span>
            <p className="mt-4 text-sm leading-relaxed text-emerald-100/80">
              Platform Sistem Informasi Manajemen Madrasah multi-tenant untuk
              semua jenjang RA, MI, MTs, dan MA/MAK — akademik, PPDB,
              keuangan, perpustakaan, inventaris, dan persuratan dalam satu
              tempat.
            </p>
          </div>
          <nav aria-label="Tautan cepat">
            <h3 className="text-sm font-bold tracking-[0.18em] text-amber-400 uppercase">
              Tautan Cepat
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {MENU.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="hover:text-amber-300">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h3 className="text-sm font-bold tracking-[0.18em] text-amber-400 uppercase">
              Modul
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {FITUR_STRIP.map((fitur) => (
                <li key={fitur.judul}>
                  <Link href="#fitur" className="hover:text-amber-300">
                    {fitur.judul}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="#modul" className="hover:text-amber-300">
                  Inventaris & Persuratan
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-[0.18em] text-amber-400 uppercase">
              Mulai
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/login" className="hover:text-amber-300">
                  Masuk ke Dashboard
                </Link>
              </li>
              <li>
                <Link href="/daftar" className="hover:text-amber-300">
                  Daftarkan Madrasah
                </Link>
              </li>
              <li>
                <Link href="#ppdb" className="hover:text-amber-300">
                  PPDB Online per Madrasah
                </Link>
              </li>
            </ul>
            <p className="mt-5 text-sm leading-relaxed text-emerald-100/80">
              Tautan PPDB publik tiap madrasah berbentuk{" "}
              <code className="font-mono text-amber-300">
                /ppdb/nama-madrasah
              </code>
              .
            </p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-emerald-100/70 sm:px-6">
            <p>© {tahun} SIM Madrasah. Seluruh hak cipta dilindungi.</p>
            <p>Foto ilustrasi dari Pexels.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
