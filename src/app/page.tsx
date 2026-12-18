import type { Metadata } from "next";
import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { LandingSekolah } from "@/components/landing-sekolah";
import { brandDariHost } from "@/lib/host-brand";
import {
  Counter,
  HeroSlideshow,
  MarqueeModul,
  MenuMobile,
  NavKaca,
  PolaIslami,
  Reveal,
} from "@/components/landing";

// Komponen interaktif di bawah lipatan dimuat terpisah agar JS awal ringan.
const PreviewModul = dynamic(() =>
  import("@/components/landing").then((m) => m.PreviewModul),
);
const Faq = dynamic(() =>
  import("@/components/landing").then((m) => m.Faq),
);
const TombolKeAtas = dynamic(() =>
  import("@/components/landing").then((m) => m.TombolKeAtas),
);

const IKON_PATH: Record<string, string[]> = {
  ppdb: ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"],
  kalender: [
    "M8 2v4M16 2v4M3 9h18",
    "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
    "m9 16 2 2 4-4",
  ],
  medali: [
    "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z",
    "M8.5 14 7 22l5-3 5 3-1.5-8",
  ],
  kartu: [
    "M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z",
    "M3 10h18",
  ],
  buku: [
    "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 0 4 4.5Z",
    "M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  ],
  toga: [
    "m12 4 10 5-10 5L2 9Z",
    "M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5",
    "M22 9v5",
  ],
  kitab: [
    "M2 5c3-1.5 6-1.5 10 1 4-2.5 7-2.5 10-1v14c-3-1.5-6-1.5-10 1-4-2.5-7-2.5-10-1Z",
    "M12 6v14",
  ],
  kwitansi: [
    "M6 2h12v20l-2-1.5L14 22l-2-1.5L10 22l-2-1.5L6 22Z",
    "M9 7h6M9 11h6M9 15h4",
  ],
  arsip: [
    "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z",
  ],
};

function Ikon({ nama, className = "h-5 w-5" }: { nama: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {(IKON_PATH[nama] ?? []).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

const FOTO = {
  hero: "https://images.pexels.com/photos/35865722/pexels-photo-35865722.jpeg?auto=compress&cs=tinysrgb&w=1600",
  sambutan:
    "https://images.pexels.com/photos/17502790/pexels-photo-17502790.jpeg?auto=compress&cs=tinysrgb&w=1000",
  akademik:
    "https://images.pexels.com/photos/32719719/pexels-photo-32719719.jpeg?auto=compress&cs=tinysrgb&w=640",
  kelas:
    "https://images.pexels.com/photos/35865693/pexels-photo-35865693.jpeg?auto=compress&cs=tinysrgb&w=640",
  perpustakaan:
    "https://images.pexels.com/photos/12719336/pexels-photo-12719336.jpeg?auto=compress&cs=tinysrgb&w=640",
  tahfidz:
    "https://images.pexels.com/photos/34400688/pexels-photo-34400688.jpeg?auto=compress&cs=tinysrgb&w=1200",
  digital:
    "https://images.pexels.com/photos/35865718/pexels-photo-35865718.jpeg?auto=compress&cs=tinysrgb&w=640",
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
    ikon: "ppdb",
    judul: "PPDB Online",
    teks: "Pendaftaran calon siswa lewat tautan publik sekolah/madrasah",
  },
  {
    ikon: "kalender",
    judul: "Absensi & Jadwal",
    teks: "Jadwal pelajaran, absensi siswa dan guru, jurnal mengajar",
  },
  {
    ikon: "medali",
    judul: "Nilai & Rapor",
    teks: "Komponen nilai, KKM, rekap, peringkat, dan rapor cetak",
  },
  {
    ikon: "kartu",
    judul: "Keuangan/SPP",
    teks: "Tagihan massal, pembayaran, kwitansi, dan kas sekolah/madrasah",
  },
  {
    ikon: "buku",
    judul: "Portal Wali",
    teks: "Wali murid memantau jadwal, kehadiran, nilai, dan tagihan anak",
  },
];

const MODUL = [
  {
    ikon: "arsip",
    judul: "PPDB → Data Siswa & Guru",
    teks: "Pendaftar PPDB terverifikasi menjadi data siswa dan wali, lengkap dengan data guru, rombel, dan mata pelajaran.",
  },
  {
    ikon: "toga",
    judul: "Absensi & Jadwal",
    teks: "Jadwal pelajaran tanpa bentrok, absensi siswa dan guru, jurnal mengajar, serta kalender sekolah/madrasah.",
  },
  {
    ikon: "kitab",
    judul: "Penilaian & Rapor",
    teks: "Komponen nilai berbobot, KKM per mata pelajaran, rekap nilai dan peringkat, sikap, ekstrakurikuler, serta rapor siap cetak.",
  },
  {
    ikon: "kwitansi",
    judul: "Keuangan & SPP",
    teks: "Jenis tagihan, tagihan massal per rombel, pembayaran sebagian atau lunas, kwitansi berterbilang, tunggakan, dan laporan kas.",
  },
  {
    ikon: "buku",
    judul: "Portal Siswa & Wali",
    teks: "Siswa dan wali murid melihat jadwal, kehadiran, nilai, tagihan SPP, pengumuman, dan notifikasi dari akunnya sendiri.",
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

type Segmen = "semua" | "umum" | "madrasah";

async function segmenDariHostDanQuery(
  searchParams: Promise<{ segmen?: string }>,
): Promise<Segmen> {
  const [params, headerList] = await Promise.all([searchParams, headers()]);
  if (params.segmen === "umum" || params.segmen === "madrasah") {
    return params.segmen;
  }
  const host = (headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "")
    .toLowerCase()
    .split(":")[0];
  if (host === "sim-madrasah.my.id" || host === "app.sim-madrasah.my.id") {
    return "madrasah";
  }
  return "semua";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ segmen?: string }>;
}): Promise<Metadata> {
  const segmen = await segmenDariHostDanQuery(searchParams);
  if (segmen === "madrasah") {
    return {
      title: "SIM Madrasah — Sistem Informasi Manajemen Madrasah",
      description:
        "Segmen madrasah dari SIM Sekolah untuk RA, MI, MTs, dan MA/MAK: PPDB, absensi, SPP, nilai/rapor, dan portal wali. Promo Rp148.000/bulan untuk 5 pertama, terkunci selama berlangganan tanpa putus; harga normal Rp248.000/bulan.",
    };
  }
  return {
    title: "SIM Sekolah — Sistem Informasi Manajemen Sekolah & Madrasah",
    description:
      "SIM Sekolah untuk SD, SMP, SMA, SMK dan madrasah RA, MI, MTs, MA/MAK. Promo Rp148.000/bulan untuk 5 pertama, terkunci selama berlangganan tanpa putus; harga normal Rp248.000/bulan.",
  };
}

const MENU = [
  { label: "Beranda", href: "#beranda" },
  { label: "Fitur", href: "#fitur" },
  { label: "Modul", href: "#modul" },
  { label: "Fasilitas", href: "#fasilitas" },
  { label: "Harga", href: "#harga" },
  { label: "Galeri", href: "#galeri" },
  { label: "FAQ", href: "#faq" },
  { label: "Kontak", href: "#kontak" },
];

function Logo({ segmen }: { segmen: Segmen }) {
  const brand = segmen === "madrasah" ? "SIM MADRASAH" : "SIM SEKOLAH";
  const jenjang =
    segmen === "madrasah"
      ? "RA · MI · MTs · MA/MAK"
      : segmen === "umum"
        ? "SD · SMP · SMA · SMK"
        : "SEKOLAH & MADRASAH";
  return (
    <span className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="flex h-11 w-10 shrink-0 items-start justify-center bg-emerald-900 pt-1.5 font-serif text-base font-semibold tracking-[-0.01em] text-amber-400 [clip-path:polygon(50%_0,100%_12%,100%_62%,50%_100%,0_62%,0_12%)]"
      >
        SS
      </span>
      <span className="leading-tight">
        <span className="block font-serif text-base font-semibold tracking-[-0.01em] whitespace-nowrap text-emerald-950 sm:text-xl">
          {brand}
        </span>
        <span className="block text-[11px] font-medium tracking-[0.18em] text-amber-600 uppercase">
          {jenjang}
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

export default async function Beranda({
  searchParams,
}: {
  searchParams: Promise<{ segmen?: string }>;
}) {
  const tahun = new Date().getFullYear();
  const segmen = await segmenDariHostDanQuery(searchParams);
  // Brand utama general: identitas visual biru/indigo, berbeda dari segmen madrasah.
  if ((await brandDariHost()) === "sekolah") {
    return <LandingSekolah segmen={segmen} />;
  }
  const isMadrasah = segmen === "madrasah";
  const brand = isMadrasah ? "SIM Madrasah" : "SIM Sekolah";
  const satuan = isMadrasah ? "madrasah" : segmen === "umum" ? "sekolah" : "sekolah/madrasah";
  const satuanJudul = isMadrasah ? "Madrasah" : segmen === "umum" ? "Sekolah" : "Sekolah/Madrasah";
  const jenjangTeks =
    segmen === "madrasah"
      ? "RA, MI, MTs, dan MA/MAK"
      : segmen === "umum"
        ? "SD, SMP, SMA, dan SMK"
        : "SD, SMP, SMA, SMK, RA, MI, MTs, dan MA/MAK";
  const jumlahJenjang = segmen === "semua" ? 9 : segmen === "madrasah" ? 5 : 4;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#fffdf7] font-sans text-slate-700">
      {/* 1. Topbar */}
      <div className="bg-emerald-950 text-emerald-50">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-x-4 px-4 py-1 text-xs sm:px-6 sm:py-2 sm:text-sm">
          <p className="min-w-0 truncate font-medium">
            <span className="sm:hidden">{brand} — {jenjangTeks}</span>
            <span className="hidden sm:inline">
              {brand} — Sistem Informasi Manajemen {satuanJudul} · {jenjangTeks}
            </span>
          </p>
          <nav aria-label="Akun" className="flex shrink-0 items-center gap-1 sm:gap-4">
            <Link href="/login" className="flex min-h-11 items-center px-2 font-semibold hover:text-amber-300 sm:min-h-0 sm:px-0">
              Masuk
            </Link>
            <Link href="/daftar" className="flex min-h-11 items-center px-2 font-semibold hover:text-amber-300 sm:min-h-0 sm:px-0">
              Daftar
            </Link>
          </nav>
        </div>
      </div>

      {/* 2. Navigasi */}
      <NavKaca>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:gap-4 sm:px-6 sm:py-3">
          <Link href="#beranda" aria-label={`${brand} — Beranda`}>
            <Logo segmen={segmen} />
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
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/daftar"
              className="flex min-h-11 items-center rounded-md bg-amber-500 px-3 text-xs font-bold tracking-wide text-emerald-950 uppercase shadow-sm transition duration-300 hover:scale-[1.03] hover:bg-amber-400 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:outline-none sm:px-5 sm:text-sm"
            >
              <span className="min-[420px]:hidden">Daftar</span>
              <span className="hidden min-[420px]:inline">Daftarkan {satuanJudul}</span>
            </Link>
            <MenuMobile items={MENU} />
          </div>
        </div>
      </NavKaca>

      <main>
        {/* 3. Hero */}
        <section id="beranda" className="relative isolate">
          <div className="relative h-[600px] w-full min-[420px]:h-[560px] sm:h-[620px] lg:h-[680px]">
            <HeroSlideshow
              fotos={[
                {
                  src: FOTO.hero,
                  alt: "Foto ilustrasi siswi Indonesia belajar di ruang kelas madrasah",
                },
                {
                  src: FOTO.sambutan,
                  alt: "Foto ilustrasi siswa Indonesia berpeci membaca Al-Qur'an",
                },
                {
                  src: FOTO.tahfidz,
                  alt: "Foto ilustrasi siswa Indonesia belajar di masjid",
                },
              ]}
            />
            <div className="absolute inset-0 flex items-center">
              <div className="mx-auto w-full max-w-7xl px-4 pb-28 sm:px-6 sm:pb-24">
                <div className="max-w-2xl">
                  <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-[11px] font-bold tracking-[0.22em] text-amber-300 uppercase ring-1 ring-white/25 backdrop-blur-md">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    {isMadrasah ? "Segmen Madrasah dari SIM Sekolah" : "Platform Manajemen Sekolah & Madrasah"}
                  </p>
                  <h1 className="mt-4 font-serif text-[34px] font-semibold leading-[1.12] tracking-[-0.025em] text-balance text-white min-[420px]:text-4xl sm:text-5xl lg:text-6xl">
                    {isMadrasah ? (
                      <>Mengelola Madrasah, Membangun Generasi <span className="text-amber-400">Qurani</span></>
                    ) : (
                      <>Mengelola {satuanJudul}, Fokus Mendidik <span className="text-amber-400">Generasi</span></>
                    )}
                  </h1>
                  <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-emerald-50/95 sm:mt-5 sm:text-lg">
                    Satu platform untuk jenjang {jenjangTeks}. Alur intinya
                    jelas: PPDB, data siswa dan guru, absensi, SPP, nilai dan
                    rapor, sampai portal wali. Setiap {satuan} memiliki ruang
                    datanya sendiri yang terisolasi, dengan Kepala {satuanJudul}
                    sebagai otoritas tertinggi di {satuan}nya.
                  </p>
                  <div className="mt-7 flex flex-col gap-3 min-[420px]:flex-row min-[420px]:flex-wrap sm:mt-8">
                    <Link
                      href="/daftar"
                      className="flex min-h-12 items-center justify-center rounded-md bg-amber-500 px-5 py-3.5 text-center text-sm font-bold tracking-wide text-emerald-950 uppercase shadow-lg sm:px-6 shadow-amber-500/25 transition duration-300 hover:scale-[1.03] hover:bg-amber-400 hover:shadow-xl hover:shadow-amber-500/30 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
                    >
                      Mulai — Daftarkan {satuanJudul}
                    </Link>
                    <Link
                      href="#fitur"
                      className="flex min-h-12 items-center justify-center rounded-md border-2 border-white/70 bg-white/5 px-5 py-3.5 text-center text-sm font-bold sm:px-6 tracking-wide text-white uppercase backdrop-blur-sm transition duration-300 hover:scale-[1.03] hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                    >
                      Lihat Fitur
                    </Link>
                  </div>
                  <nav aria-label="Pilih segmen" className="mt-6 flex flex-wrap gap-2">
                    {([
                      ["semua", "Semua", "/?segmen=semua"],
                      ["umum", "Sekolah Umum · SD/SMP/SMA/SMK", "/?segmen=umum"],
                      ["madrasah", "Madrasah · RA/MI/MTs/MA/MAK", "/?segmen=madrasah"],
                    ] as const).map(([kode, label, href]) => (
                      <Link key={kode} href={href} aria-current={segmen === kode ? "page" : undefined} className={`flex min-h-11 items-center rounded-full px-4 py-2 text-xs font-bold ring-1 backdrop-blur-md transition sm:text-sm ${segmen === kode ? "bg-amber-500 text-emerald-950 ring-amber-300" : "bg-white/10 text-white ring-white/30 hover:bg-white/20"}`}>
                        {label}
                      </Link>
                    ))}
                  </nav>
                  <p className="mt-4 inline-flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1 rounded-2xl px-4 py-2 text-xs sm:mt-8 sm:gap-x-3 sm:rounded-full bg-emerald-950/35 px-4 py-2 text-xs font-semibold text-emerald-50 ring-1 ring-white/20 backdrop-blur-md sm:text-sm">
                    PPDB <span aria-hidden="true" className="text-amber-400">✦</span>
                    Absensi <span aria-hidden="true" className="text-amber-400">✦</span>
                    SPP <span aria-hidden="true" className="text-amber-400">✦</span>
                    Rapor <span aria-hidden="true" className="text-amber-400">✦</span>
                    Portal Wali
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Strip fitur melayang */}
        <section id="fitur" className="relative z-10 scroll-mt-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="-mt-20 grid grid-cols-1 gap-2 rounded-2xl bg-white p-3 shadow-xl ring-1 ring-emerald-900/10 min-[420px]:grid-cols-2 sm:gap-4 sm:p-6 lg:grid-cols-5">
              {FITUR_STRIP.map((fitur, i) => (
                <Reveal key={fitur.judul} delay={i * 80}>
                <div className="group relative flex h-full gap-3 overflow-hidden rounded-xl p-3 transition duration-300 hover:-translate-y-1.5 hover:bg-[#fffdf7] hover:shadow-lg hover:shadow-emerald-900/10 lg:flex-col lg:gap-2">
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-gradient-to-r from-emerald-700 via-amber-500 to-amber-400 transition-transform duration-500 group-hover:scale-x-100"
                  />
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-800 to-emerald-600 text-amber-300 shadow-md shadow-emerald-900/20 transition duration-300 group-hover:scale-110">
                    <Ikon nama={fitur.ikon} />
                  </span>
                  <span>
                    <span className="block font-serif text-base font-semibold leading-snug text-emerald-950">
                      {fitur.judul}
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-slate-500">
                      {fitur.teks}
                    </span>
                  </span>
                </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <div className="mt-14">
          <MarqueeModul
            items={[
              "PPDB Online",
              "Data Siswa & Guru",
              "Absensi",
              "Keuangan / SPP",
              "Nilai & Rapor",
              "Portal Wali",
              "Modul Tambahan: Perpustakaan",
              "Modul Tambahan: Inventaris",
              "Modul Tambahan: Persuratan",
              "Pengumuman",
            ]}
          />
        </div>

        {/* 5. Sambutan */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <Reveal className="relative">
              <div
                aria-hidden="true"
                className="absolute -top-4 -left-4 h-full w-full rounded-2xl border-2 border-amber-500/50"
              />
              <div className="group relative h-64 overflow-hidden rounded-2xl shadow-lg min-[420px]:h-80 sm:h-[420px]">
              <Image
                src={FOTO.sambutan}
                alt="Foto ilustrasi siswa dan guru dalam kegiatan madrasah"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                quality={75}
                className="object-cover transition duration-700 ease-out group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-emerald-950/60 to-transparent"
              />
              </div>
            </Reveal>
            <Reveal delay={120}>
              <Eyebrow>Selamat Datang</Eyebrow>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.16] tracking-[-0.022em] text-emerald-950 sm:text-4xl">
                Selamat datang di {brand}
              </h2>
              <p className="mt-5 leading-relaxed">
                {brand} membantu kepala {satuan}, guru, tata usaha, dan
                bendahara mengelola operasional {satuan} secara tertib dan
                transparan. Data setiap {satuan} terpisah dan aman dalam
                akunnya masing-masing, dengan peran pengguna yang jelas —
                admin, kepala {satuan}, guru, tata usaha, bendahara, hingga
                pustakawan.
              </p>
              <p className="mt-4 leading-relaxed">
                Alur inti yang dipakai setiap hari: PPDB menjadi data siswa,
                absensi dan jadwal, tagihan SPP, penilaian dan rapor, lalu
                portal wali. Perpustakaan, inventaris, dan persuratan tersedia
                sebagai modul tambahan bila madrasah membutuhkannya.
              </p>
              <dl className="mt-8 grid grid-cols-4 gap-3 sm:gap-6">
                <Counter target={jumlahJenjang} label="Jenjang" />
                <Counter target={6} label="Alur Inti" />
                <Counter target={1} label="Platform" />
                <Counter target={24} suffix="/7" label="Akses" />
              </dl>
              <Link
                href="#modul"
                className="mt-9 inline-flex min-h-12 items-center rounded-md bg-emerald-900 px-6 py-3 text-sm font-bold tracking-wide text-white uppercase shadow transition duration-300 hover:scale-[1.03] hover:bg-emerald-800 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:outline-none"
              >
                Pelajari Selengkapnya
              </Link>
            </Reveal>
          </div>
        </section>

        {/* 6. Modul / akademik */}
        <section id="modul" className="relative scroll-mt-24 overflow-hidden bg-[#faf6ec]">
          <PolaIslami className="text-emerald-900/[0.05]" />
          <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
            <Reveal><Eyebrow>Modul</Eyebrow>
            <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.16] tracking-[-0.022em] text-emerald-950 sm:text-4xl">
              Jelajahi. Kelola. Tumbuh.
            </h2></Reveal>
            <div className="mt-10 grid items-center gap-10 lg:grid-cols-[1fr_380px]">
              <div className="grid gap-5 sm:grid-cols-2">
                {MODUL.map((modul, i) => (
                  <Reveal key={modul.judul} delay={i * 90} className="h-full">
                  <article className="group h-full rounded-xl bg-white p-6 shadow-sm ring-1 ring-emerald-900/10 transition duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-emerald-900/10">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-800 to-emerald-600 text-amber-300 shadow-md shadow-emerald-900/20 transition duration-300 group-hover:scale-110">
                      <Ikon nama={modul.ikon} className="h-6 w-6" />
                    </span>
                    <h3 className="mt-4 font-serif text-xl font-semibold leading-snug tracking-[-0.015em] text-emerald-950">
                      {modul.judul}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-500">
                      {modul.teks}
                    </p>
                  </article>
                  </Reveal>
                ))}
              </div>
              <Reveal delay={150}>
              <figure className="group mx-auto w-full max-w-sm">
                <div className="relative aspect-square overflow-hidden rounded-full shadow-xl ring-8 ring-white">
                  <Image
                    src={FOTO.akademik}
                    alt="Foto ilustrasi siswa madrasah belajar bersama"
                    fill
                    sizes="(max-width: 1024px) 80vw, 380px"
                  quality={75}
                    className="object-cover transition duration-700 ease-out group-hover:scale-105"
                  />
                </div>
                <figcaption className="-mt-10 relative mx-auto w-4/5 rounded-xl bg-emerald-900 px-5 py-4 text-center shadow-lg transition duration-300 group-hover:-translate-y-1">
                  <span className="block font-serif text-lg font-semibold leading-snug tracking-[-0.012em] text-white italic">
                    Tumbuh Holistik
                  </span>
                  <span className="mt-0.5 block text-sm text-amber-300">
                    Ilmu · Akhlak · Prestasi
                  </span>
                </figcaption>
              </figure>
              </Reveal>
            </div>
          </div>
        </section>

        {/* 6b. Pratinjau modul interaktif */}
        <section className="relative overflow-hidden bg-white">
          <PolaIslami className="text-emerald-900/[0.04]" />
          <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
            <Reveal>
              <Eyebrow>Pratinjau</Eyebrow>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.16] tracking-[-0.022em] text-emerald-950 sm:text-4xl">
                Lihat Cara Kerjanya
              </h2>
              <p className="mt-4 max-w-2xl leading-relaxed">
                Klik setiap tab untuk melihat gambaran tampilan modulnya —
                dari dashboard akademik sampai portal wali murid.
              </p>
            </Reveal>
            <Reveal delay={120} className="mt-10">
              <PreviewModul />
            </Reveal>
          </div>
        </section>

        {/* 7. Fasilitas */}
        <section
          id="fasilitas"
          className="mx-auto max-w-7xl scroll-mt-24 px-4 py-12 sm:px-6 sm:py-16 lg:py-24"
        >
          <Eyebrow>Fasilitas & Layanan</Eyebrow>
          <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.16] tracking-[-0.022em] text-emerald-950 sm:text-4xl">
            Mendukung Setiap Ruang {satuanJudul}
          </h2>
          <div className="mt-10 grid gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FASILITAS.map((item, i) => (
              <Reveal key={item.judul} delay={i * 90} className="h-full">
              <article className="group h-full overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-emerald-900/10 transition duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-emerald-900/10">
                <div className="relative h-44 overflow-hidden">
                  <Image
                    src={item.foto}
                    alt={item.alt}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    quality={75}
                    className="object-cover transition duration-700 ease-out group-hover:scale-110"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-emerald-950/55 via-transparent to-transparent opacity-70 transition duration-500 group-hover:opacity-100"
                  />
                </div>
                <div className="p-5">
                  <h3 className="font-serif text-lg font-semibold leading-snug tracking-[-0.012em] text-emerald-950 transition duration-300 group-hover:-translate-y-0.5 group-hover:text-emerald-800">
                    {item.judul}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    {item.teks}
                  </p>
                </div>
              </article>
              </Reveal>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link
              href="#fitur"
              className="inline-flex min-h-12 items-center rounded-md border-2 border-emerald-900 px-6 py-3 text-sm font-bold tracking-wide text-emerald-900 uppercase transition hover:bg-emerald-900 hover:text-white"
            >
              Lihat Semua Fitur
            </Link>
          </div>
        </section>

        {/* 8. Galeri */}
        <section id="galeri" className="scroll-mt-24 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
            <Eyebrow>Galeri</Eyebrow>
            <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.16] tracking-[-0.022em] text-emerald-950 sm:text-4xl">
              Kehidupan {satuanJudul}
            </h2>
            <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
              {GALERI.map((foto, i) => (
                <Reveal key={foto.id} delay={i * 80}>
                <div
                  className={`group relative overflow-hidden rounded-xl shadow-sm ${
                    i === GALERI.length - 1
                      ? "col-span-2 h-44 md:col-span-1 md:h-52 lg:col-span-1 lg:h-64"
                      : "h-44 sm:h-52 lg:h-64"
                  }`}
                >
                  <Image
                    src={`https://images.pexels.com/photos/${foto.id}/pexels-photo-${foto.id}.jpeg?auto=compress&cs=tinysrgb&w=480`}
                    alt={foto.alt}
                    fill
                    sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
                    quality={75}
                    className="object-cover transition duration-700 ease-out group-hover:scale-110"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-emerald-950/70 via-emerald-950/0 to-transparent opacity-0 transition duration-500 group-hover:opacity-100"
                  />
                  <p className="absolute inset-x-0 bottom-0 translate-y-3 px-4 pb-4 text-sm font-semibold text-white opacity-0 transition duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                    Kehidupan {satuanJudul}
                  </p>
                </div>
                </Reveal>
              ))}
            </div>
            <div className="mt-10 text-center">
              <Link
                href="#ppdb"
                className="inline-flex min-h-12 items-center rounded-md border-2 border-emerald-900 px-6 py-3 text-sm font-bold tracking-wide text-emerald-900 uppercase transition hover:bg-emerald-900 hover:text-white"
              >
                Info PPDB Online
              </Link>
            </div>
          </div>
        </section>

        {/* 8b. FAQ */}
        <section id="faq" className="scroll-mt-24 bg-[#faf6ec]">
          <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
            <Reveal className="text-center">
              <Eyebrow>Tanya Jawab</Eyebrow>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.16] tracking-[-0.022em] text-emerald-950 sm:text-4xl">
                Pertanyaan yang Sering Diajukan
              </h2>
            </Reveal>
            <Reveal delay={120} className="mt-10">
              <Faq
                items={[
                  {
                    tanya: "Apakah bisa mulai secara gratis?",
                    jawab:
                      "Bisa. Daftarkan sekolah/madrasah Anda lewat tombol daftar, buat akun admin, dan langsung gunakan modul-modulnya — mulai dari data master, jadwal, sampai PPDB online.",
                  },
                  {
                    tanya: "Jenjang apa saja yang didukung?",
                    jawab:
                      "Sekolah umum SD, SMP, SMA, SMK dan madrasah RA, MI, MTs, MA/MAK. Tingkat kelas, rombel, mata pelajaran, dan kurikulum dapat disesuaikan dengan kebutuhan masing-masing jenjang.",
                  },
                  {
                    tanya: "Bagaimana PPDB publik bekerja?",
                    jawab:
                      "Setiap sekolah/madrasah memperoleh tautan publik sendiri berbentuk /ppdb/nama-sekolah. Calon wali murid mengisi formulir tanpa login dan menerima nomor pendaftaran, lalu panitia memverifikasi berkas, mengatur kuota gelombang, dan menerima pendaftar yang otomatis menjadi data siswa.",
                  },
                  {
                    tanya: "Apakah data antar sekolah/madrasah terpisah?",
                    jawab:
                      "Ya. Setiap sekolah/madrasah memiliki ruang datanya sendiri yang terisolasi, dan Kepala Sekolah/Madrasah adalah otoritas tertinggi di dalam lembaganya. Operator platform hanya mengurus pendaftaran dan status langganan; operator tidak dapat membuka data siswa, nilai, absensi, atau keuangan tanpa izin bantuan sementara dari Admin/Kepala. Izin itu berbatas waktu, dapat dicabut, dan pemakaiannya tercatat di audit log.",
                  },
                  {
                    tanya: "Apakah sekolah/madrasah dapat membawa pulang datanya?",
                    jawab:
                      "Bisa. Admin/Kepala dapat mengekspor seluruh data tenant dalam satu berkas JSON, termasuk saat langganan nonaktif. Penghapusan tenant hanya dapat diminta sekolah/madrasah sendiri dengan konfirmasi kata sandi dan slug, melewati masa tenggang 30 hari yang masih dapat dibatalkan; operator tidak dapat menghapus data sekolah/madrasah sepihak.",
                  },
                  {
                    tanya: "Berapa biayanya dan bagaimana syarat promonya?",
                    jawab:
                      "Harga normal Rp248.000/bulan. Lima sekolah/madrasah pertama mendapat promo Rp148.000/bulan yang terkunci selama berlangganan tanpa putus, termasuk fitur inti operasional dan landing page premium. Tanpa coba gratis penuh: demo 10 menit, lalu bulan pertama berbayar dengan pendampingan input data. Berhenti kapan pun tanpa denda, berlaku akhir bulan yang sudah dibayar, dan data dapat diekspor sampai 30 hari setelah berhenti.",
                  },
                  {
                    tanya: "Apa alamat resmi SIM Sekolah dan SIM Madrasah?",
                    jawab:
                      "Brand utama SIM Sekolah di simsekolahku.my.id dengan aplikasi app.simsekolahku.my.id. Segmen madrasah tetap di sim-madrasah.my.id dengan aplikasi app.sim-madrasah.my.id.",
                  },
                ]}
              />
            </Reveal>
          </div>
        </section>

        {/* Harga promo */}
        <section id="harga" className="scroll-mt-24 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:py-24">
            <Reveal className="mx-auto max-w-3xl text-center">
              <Eyebrow>Harga Promo</Eyebrow>
              <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.16] tracking-[-0.022em] text-emerald-950 sm:text-4xl">
                Rp148.000/bulan untuk 5 {satuan} pertama
              </h2>
              <p className="mt-4 leading-relaxed">
                Harga bulanan, bukan tahunan di muka. Harga normal
                Rp248.000/bulan; 5 {satuan} pertama mendapat promo
                Rp148.000/bulan yang terkunci selama berlangganan tanpa
                putus. Sudah termasuk fitur inti operasional {satuan} dan
                landing page premium yang dapat dikustom admin (logo, warna,
                foto, isi) dengan persetujuan kepala {satuan}.
              </p>
            </Reveal>
            <Reveal delay={120} className="mx-auto mt-10 max-w-2xl">
              <article className="rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 p-6 text-white shadow-xl sm:p-8">
                <p className="text-xs font-bold tracking-[0.22em] text-amber-400 uppercase">Promo 5 Pertama</p>
                <p className="mt-3 font-serif text-4xl font-semibold sm:text-5xl">Rp148.000<span className="text-lg font-normal text-emerald-100">/bulan</span></p>
                <p className="mt-2 text-sm font-semibold text-emerald-100/80">Harga normal <span className="line-through">Rp248.000/bulan</span> · promo terkunci selama berlangganan tanpa putus</p>
                <ul className="mt-6 grid gap-3 text-sm leading-relaxed text-emerald-50 sm:grid-cols-2">
                  {["PPDB online per sekolah/madrasah","Data siswa, guru, kelas & rombel","Absensi, jadwal & jurnal","Pencatatan SPP, kwitansi & kas","Nilai, rapor & portal wali","Landing page premium"].map((item) => (
                    <li key={item} className="flex gap-2"><span aria-hidden="true" className="text-amber-400">✓</span>{item}</li>
                  ))}
                </ul>
                <div className="mt-6 rounded-2xl bg-white/[0.07] p-4 text-sm leading-relaxed text-emerald-50 ring-1 ring-white/10">
                  <p><strong className="text-white">Syarat ringkas:</strong> tanpa coba gratis penuh — mulai dengan demo 10 menit, lalu bulan pertama berbayar dengan pendampingan input data. Berhenti kapan pun tanpa denda, berlaku akhir bulan yang sudah dibayar; data dapat diekspor sampai 30 hari setelah berhenti.</p>
                  <p className="mt-2">Pembayaran SPP saat ini pencatatan/persetujuan manual dan WhatsApp berupa antrean manual wa.me — bukan payment gateway atau pengiriman WhatsApp otomatis.</p>
                </div>
                <Link href="/daftar" className="mt-7 flex min-h-12 items-center justify-center rounded-md bg-amber-500 px-6 py-3 text-sm font-bold tracking-wide text-emerald-950 uppercase transition hover:bg-amber-400">
                  Daftarkan {satuanJudul}
                </Link>
              </article>
            </Reveal>
          </div>
        </section>

        {/* 9. Banner PPDB */}
        <section id="ppdb" className="scroll-mt-24 px-4 pb-12 sm:px-6 sm:pb-16 lg:pb-24">
          <Reveal><div className="relative mx-auto max-w-7xl overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 px-6 py-10 shadow-xl sm:px-10 lg:px-14">
            <PolaIslami className="text-white/[0.06]" />
            <div className="relative flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold tracking-[0.22em] text-amber-400 uppercase">
                  Penerimaan Peserta Didik Baru
                </p>
                <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.16] tracking-[-0.022em] text-white sm:text-4xl">
                  PPDB Online untuk Tahun Ajaran Baru
                </h2>
                <p className="mt-4 leading-relaxed text-emerald-50/95">
                  Setiap sekolah/madrasah yang terdaftar memperoleh tautan PPDB publik
                  sendiri, misalnya{" "}
                  <code className="rounded bg-emerald-950/70 px-2 py-0.5 font-mono text-[13px] break-all text-amber-300 sm:text-sm">
                    /ppdb/nama-sekolah
                  </code>
                  . Calon wali murid mendaftar lewat tautan sekolah/madrasah tujuannya, lalu panitia memverifikasi berkas dan
                  mengumumkan hasil seleksi dari dashboard.
                </p>
              </div>
              <Link
                href="/daftar"
                className="flex min-h-12 w-full shrink-0 items-center justify-center rounded-md bg-amber-500 px-6 py-4 text-center text-sm font-bold sm:w-auto sm:px-7 tracking-wide text-emerald-950 uppercase shadow-lg shadow-amber-500/25 transition duration-300 hover:scale-[1.04] hover:bg-amber-400 hover:shadow-xl focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
              >
                Daftarkan {satuanJudul} Anda
              </Link>
            </div>
          </div></Reveal>
        </section>
      </main>

      {/* 10. Footer */}
      <footer id="kontak" className="scroll-mt-24 bg-emerald-950 text-emerald-100">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-11 w-10 shrink-0 items-start justify-center bg-amber-500 pt-1.5 font-serif text-base font-semibold tracking-[-0.01em] text-emerald-950 [clip-path:polygon(50%_0,100%_12%,100%_62%,50%_100%,0_62%,0_12%)]"
              >
                SS
              </span>
              <span className="font-serif text-xl font-semibold leading-snug tracking-[-0.015em] text-white">
                {brand.toUpperCase()}
              </span>
            </span>
            <p className="mt-4 text-sm leading-relaxed text-emerald-100/80">
              {brand} adalah {isMadrasah ? "segmen madrasah dari SIM Sekolah" : "platform Sistem Informasi Manajemen Sekolah & Madrasah"} untuk jenjang {jenjangTeks} — PPDB, data siswa dan guru, absensi, SPP, nilai dan rapor, serta portal wali, dengan data tiap {satuan} terpisah.
            </p>
          </div>
          <nav aria-label="Tautan cepat">
            <h3 className="text-sm font-bold tracking-[0.18em] text-amber-400 uppercase">
              Tautan Cepat
            </h3>
            <ul className="mt-2 text-sm sm:mt-4 sm:space-y-2.5">
              {MENU.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="flex min-h-11 items-center hover:text-amber-300 sm:min-h-0">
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
            <ul className="mt-2 text-sm sm:mt-4 sm:space-y-2.5">
              {FITUR_STRIP.map((fitur) => (
                <li key={fitur.judul}>
                  <Link href="#fitur" className="flex min-h-11 items-center hover:text-amber-300 sm:min-h-0">
                    {fitur.judul}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="#modul" className="flex min-h-11 items-center hover:text-amber-300 sm:min-h-0">
                  Inventaris & Persuratan
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-[0.18em] text-amber-400 uppercase">
              Mulai
            </h3>
            <ul className="mt-2 text-sm sm:mt-4 sm:space-y-2.5">
              <li>
                <Link href="/login" className="flex min-h-11 items-center hover:text-amber-300 sm:min-h-0">
                  Masuk ke Dashboard
                </Link>
              </li>
              <li>
                <Link href="/daftar" className="flex min-h-11 items-center hover:text-amber-300 sm:min-h-0">
                  Daftarkan {satuanJudul}
                </Link>
              </li>
              <li>
                <Link href="#ppdb" className="flex min-h-11 items-center hover:text-amber-300 sm:min-h-0">
                  PPDB Online per {satuanJudul}
                </Link>
              </li>
            </ul>
            <p className="mt-5 text-sm leading-relaxed text-emerald-100/80">
              Tautan PPDB publik tiap {satuan} berbentuk{" "}
              <code className="font-mono text-amber-300">
                /ppdb/nama-sekolah
              </code>
              .
            </p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-emerald-100/70 sm:px-6">
            <p>© {tahun} {brand}. Seluruh hak cipta dilindungi.</p>
            <p>Foto ilustrasi dari Pexels.</p>
          </div>
        </div>
      </footer>
      <TombolKeAtas />
    </div>
  );
}
