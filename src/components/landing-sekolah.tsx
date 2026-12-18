import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/landing";

/**
 * Landing brand utama SIM Sekolah (simsekolahku.my.id).
 * Identitas general modern: biru/indigo + cyan, latar terang, sans dominan.
 * Berbeda tegas dari segmen SIM Madrasah (emerald-emas, serif, Islami).
 */

export type SegmenSekolah = "semua" | "umum" | "madrasah";

const FOTO = {
  hero: "https://images.pexels.com/photos/8617762/pexels-photo-8617762.jpeg?auto=compress&cs=tinysrgb&w=1200",
  sd: "https://images.pexels.com/photos/31940733/pexels-photo-31940733.jpeg?auto=compress&cs=tinysrgb&w=900",
  smp: "https://images.pexels.com/photos/35865718/pexels-photo-35865718.jpeg?auto=compress&cs=tinysrgb&w=900",
  sma: "https://images.pexels.com/photos/35865722/pexels-photo-35865722.jpeg?auto=compress&cs=tinysrgb&w=900",
};

const MENU = [
  { label: "Fitur", href: "#fitur" },
  { label: "Alur Kerja", href: "#alur" },
  { label: "Dashboard", href: "#dashboard" },
  { label: "Jenjang", href: "#jenjang" },
  { label: "Harga", href: "#harga" },
  { label: "FAQ", href: "#faq" },
];

const ALUR = [
  { ikon: "✎", judul: "PPDB Online", teks: "Calon siswa mendaftar lewat tautan publik sekolah, panitia memverifikasi berkas dan kuota." },
  { ikon: "▦", judul: "Data Siswa & Guru", teks: "Pendaftar diterima otomatis menjadi data siswa dan wali, lengkap dengan rombel dan mapel." },
  { ikon: "✓", judul: "Absensi & Jadwal", teks: "Jadwal tanpa bentrok, absensi siswa dan guru, jurnal mengajar, kalender akademik." },
  { ikon: "Rp", judul: "SPP & Keuangan", teks: "Tagihan massal per kelas, pembayaran, kwitansi, tunggakan, dan laporan kas." },
  { ikon: "★", judul: "Nilai & Rapor", teks: "Komponen nilai berbobot, KKM, rekap dan peringkat, rapor siap cetak." },
  { ikon: "◎", judul: "Portal Wali", teks: "Wali memantau jadwal, kehadiran, nilai, dan tagihan anak dari akunnya sendiri." },
];

const MODUL_TAMBAHAN = [
  "Perpustakaan", "Inventaris", "Persuratan", "Landing Page Sekolah",
  "Upload Berkas & Foto", "Antrean WhatsApp Manual", "Pembayaran SPP Manual/Demo", "Domain Khusus",
];

function LogoSekolah() {
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 shadow-lg shadow-blue-600/25">
        <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
          <path d="M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2Z" />
          <path d="M12 6v14" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className="block text-lg font-extrabold tracking-tight whitespace-nowrap text-slate-900 sm:text-xl">
          SIM <span className="text-blue-700">Sekolah</span>
        </span>
        <span className="block text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
          SD · SMP · SMA · SMK · Madrasah
        </span>
      </span>
    </span>
  );
}

function DashboardMock() {
  const baris = [
    { label: "Kehadiran hari ini", nilai: "96,4%", lebar: "w-[96%]", warna: "bg-cyan-500" },
    { label: "SPP terbayar bulan ini", nilai: "82%", lebar: "w-[82%]", warna: "bg-blue-600" },
    { label: "Pendaftar PPDB terverifikasi", nilai: "74%", lebar: "w-[74%]", warna: "bg-indigo-500" },
  ];
  return (
    <div className="rounded-3xl bg-white p-5 shadow-2xl shadow-blue-900/15 ring-1 ring-slate-200 sm:p-6" aria-label="Pratinjau dashboard SIM Sekolah">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-blue-700 uppercase">Dashboard Sekolah</p>
          <p className="mt-1 text-lg font-extrabold tracking-tight text-slate-900">Operasional hari ini</p>
        </div>
        <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-bold text-cyan-800 ring-1 ring-cyan-200">Tahun Ajaran Aktif</span>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-3 text-center">
        {[
          ["1.248", "Siswa aktif"],
          ["86", "Guru & staf"],
          ["42", "Rombel"],
        ].map(([angka, label]) => (
          <div key={label} className="rounded-2xl bg-slate-50 px-2 py-3 ring-1 ring-slate-100">
            <p className="text-xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-2xl">{angka}</p>
            <p className="mt-0.5 text-[11px] font-semibold text-slate-500 sm:text-xs">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 space-y-4">
        {baris.map((b) => (
          <div key={b.label}>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-700">{b.label}</span>
              <span className="font-extrabold text-slate-900 tabular-nums">{b.nilai}</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full rounded-full ${b.lebar} ${b.warna}`} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {["PPDB", "Absensi", "SPP per Kelas", "Rapor", "Portal Wali"].map((chip) => (
          <span key={chip} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 ring-1 ring-blue-100">{chip}</span>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-400">Angka pada pratinjau adalah contoh tampilan.</p>
    </div>
  );
}

export function LandingSekolah({ segmen }: { segmen: SegmenSekolah }) {
  const tahun = new Date().getFullYear();
  const jenjangTeks =
    segmen === "madrasah"
      ? "RA, MI, MTs, dan MA/MAK"
      : segmen === "umum"
        ? "SD, SMP, SMA, dan SMK"
        : "SD, SMP, SMA, SMK, dan madrasah RA–MA/MAK";

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 font-sans text-slate-700">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="#beranda" aria-label="SIM Sekolah — Beranda"><LogoSekolah /></Link>
          <nav aria-label="Menu utama" className="hidden items-center gap-6 text-sm font-semibold text-slate-700 lg:flex">
            {MENU.map((item) => (
              <Link key={item.href} href={item.href} className="transition hover:text-blue-700">{item.label}</Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/login" className="flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100 hover:text-blue-800 sm:px-4">Masuk</Link>
            <Link href="/daftar" className="flex min-h-11 items-center rounded-xl bg-blue-700 px-4 text-sm font-bold text-white shadow-lg shadow-blue-700/25 transition hover:bg-blue-800 sm:px-5">
              <span className="min-[420px]:hidden">Daftar</span>
              <span className="hidden min-[420px]:inline">Daftarkan Sekolah</span>
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero general: terang, sans, foto sekolah umum + dashboard */}
        <section id="beranda" className="relative overflow-hidden bg-[linear-gradient(180deg,#eff6ff_0%,#ffffff_70%)]">
          <div aria-hidden="true" className="pointer-events-none absolute -top-32 right-0 h-96 w-96 rounded-full bg-cyan-300/25 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute top-64 -left-32 h-80 w-80 rounded-full bg-indigo-300/20 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pt-12 pb-14 sm:px-6 sm:pt-16 lg:grid-cols-2 lg:gap-14 lg:pt-20 lg:pb-20">
            <Reveal>
              <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-bold tracking-wide text-blue-800 ring-1 ring-blue-200">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-cyan-500" />
                Sistem Informasi Manajemen Sekolah
              </p>
              <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-balance text-slate-950 sm:text-5xl lg:text-[3.4rem]">
                Kelola sekolah lebih rapi, <span className="bg-gradient-to-r from-blue-700 to-cyan-600 bg-clip-text text-transparent">dari PPDB sampai rapor.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Satu platform operasional untuk {jenjangTeks}: pendaftaran siswa baru,
                data siswa dan guru, absensi, SPP, nilai dan rapor, sampai portal wali.
                Data tiap sekolah terpisah, kepala sekolah otoritas tertinggi di lembaganya.
              </p>
              <div className="mt-7 flex flex-col gap-3 min-[420px]:flex-row">
                <Link href="/daftar" className="flex min-h-12 items-center justify-center rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-blue-700/25 transition hover:-translate-y-0.5 hover:bg-blue-800">
                  Mulai — Daftarkan Sekolah
                </Link>
                <Link href="#alur" className="flex min-h-12 items-center justify-center rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-slate-800 ring-1 ring-slate-300 transition hover:ring-blue-400 hover:text-blue-800">
                  Lihat Alur Kerja
                </Link>
              </div>
              <nav aria-label="Pilih segmen" className="mt-7 flex flex-wrap gap-2">
                {([
                  ["semua", "Semua Jenjang", "/?segmen=semua"],
                  ["umum", "Sekolah Umum · SD–SMK", "/?segmen=umum"],
                  ["madrasah", "Madrasah · RA–MA/MAK", "/?segmen=madrasah"],
                ] as const).map(([kode, label, href]) => (
                  <Link key={kode} href={href} aria-current={segmen === kode ? "page" : undefined}
                    className={`flex min-h-11 items-center rounded-full px-4 py-2 text-xs font-bold ring-1 transition sm:text-sm ${segmen === kode ? "bg-blue-700 text-white ring-blue-700" : "bg-white text-slate-700 ring-slate-300 hover:ring-blue-400 hover:text-blue-800"}`}>
                    {label}
                  </Link>
                ))}
              </nav>
              {segmen === "madrasah" ? (
                <p className="mt-4 max-w-xl rounded-2xl bg-emerald-50 px-4 py-3 text-sm leading-relaxed text-emerald-950 ring-1 ring-emerald-200">
                  Segmen madrasah punya rumah khususnya sendiri:{" "}
                  <a href="https://sim-madrasah.my.id" className="font-bold underline decoration-amber-500 decoration-2 underline-offset-4">SIM Madrasah di sim-madrasah.my.id</a>{" "}
                  — fitur operasionalnya sama, tampilannya khas madrasah.
                </p>
              ) : null}
              <p className="mt-6 text-sm font-semibold text-slate-500">
                Promo pembuka: <span className="font-extrabold text-slate-900">Rp148.000/bulan</span> untuk 5 sekolah/madrasah pertama, terkunci selama berlangganan tanpa putus. Harga normal Rp248.000/bulan.
              </p>
            </Reveal>
            <Reveal delay={120} className="relative">
              <div className="relative h-64 overflow-hidden rounded-3xl shadow-xl ring-1 ring-slate-200 min-[420px]:h-80 lg:h-[380px]">
                <Image src={FOTO.hero} alt="Foto ilustrasi guru dan siswa Indonesia berseragam sekolah umum belajar di kelas" fill priority quality={75} sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
              </div>
              <div className="relative z-10 mx-2 -mt-16 sm:mx-6 lg:-mt-24 lg:ml-16">
                <DashboardMock />
              </div>
            </Reveal>
          </div>
        </section>

        {/* Alur kerja */}
        <section id="alur" className="scroll-mt-24 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
            <Reveal>
              <p className="text-xs font-extrabold tracking-[0.2em] text-blue-700 uppercase">Alur Kerja</p>
              <h2 className="mt-3 max-w-2xl text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Satu alur operasional, bukan aplikasi yang terpisah-pisah</h2>
              <p className="mt-4 max-w-2xl leading-relaxed text-slate-600">Data mengalir dari pendaftaran sampai rapor, jadi tata usaha tidak menginput hal yang sama berulang kali.</p>
            </Reveal>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ALUR.map((item, i) => (
                <Reveal key={item.judul} delay={i * 70} className="h-full">
                  <article className="group h-full rounded-3xl bg-slate-50 p-6 ring-1 ring-slate-200/80 transition duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-xl hover:shadow-blue-900/10 hover:ring-blue-200">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-700 to-cyan-600 text-base font-extrabold text-white shadow-lg shadow-blue-700/25">{item.ikon}</span>
                    <h3 className="mt-4 text-lg font-extrabold tracking-tight text-slate-950">{item.judul}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.teks}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Dashboard / fitur */}
        <section id="dashboard" className="scroll-mt-24 bg-slate-950 text-white">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-2 lg:gap-16">
            <Reveal>
              <p className="text-xs font-extrabold tracking-[0.2em] text-cyan-400 uppercase">Dashboard & Kontrol</p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Kepala sekolah memegang kendali, data tetap milik sekolah</h2>
              <ul className="mt-6 space-y-4 text-[15px] leading-relaxed text-slate-300">
                {[
                  ["Data terpisah per sekolah", "Setiap sekolah/madrasah punya ruang data sendiri yang terisolasi."],
                  ["Operator tidak bisa mengintip", "Operator platform hanya mengurus pendaftaran dan langganan; membuka data sekolah perlu izin bantuan sementara dari Admin/Kepala, tercatat di audit log."],
                  ["Peran jelas", "Admin, kepala sekolah, guru, tata usaha, bendahara, pustakawan, siswa, dan wali — masing-masing hanya melihat yang menjadi haknya."],
                  ["Bisa ekspor data", "Seluruh data sekolah dapat diekspor dalam satu berkas JSON, termasuk saat langganan nonaktif."],
                ].map(([judul, teks]) => (
                  <li key={judul} className="flex gap-3">
                    <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-xs font-extrabold text-cyan-300 ring-1 ring-cyan-400/40">✓</span>
                    <span><strong className="text-white">{judul}.</strong> {teks}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={120}>
              <div id="fitur" className="scroll-mt-28 rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10 sm:p-8">
                <h3 className="text-lg font-extrabold tracking-tight">Modul tambahan bila dibutuhkan</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">Fitur inti sama untuk semua sekolah. Modul berikut diaktifkan per sekolah sebagai add-on, tanpa mengubah sistem yang sudah berjalan.</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {MODUL_TAMBAHAN.map((modul) => (
                    <span key={modul} className="rounded-full bg-white/10 px-3.5 py-2 text-sm font-semibold text-slate-100 ring-1 ring-white/15">{modul}</span>
                  ))}
                </div>
                <p className="mt-5 text-sm leading-relaxed text-slate-300">
                  Landing page tiap sekolah juga bisa dikustom admin — logo, warna, foto, program, fasilitas, galeri, berita — lalu disetujui kepala sekolah sebelum tampil publik, dengan tombol PPDB sekolah itu sendiri.
                </p>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Jenjang */}
        <section id="jenjang" className="scroll-mt-24 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
            <Reveal>
              <p className="text-xs font-extrabold tracking-[0.2em] text-blue-700 uppercase">Jenjang</p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Untuk sekolah umum, madrasah tetap punya segmennya</h2>
            </Reveal>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { foto: FOTO.sd, kode: "SD", nama: "Sekolah Dasar", teks: "Kelas 1–6, rombel, absensi, dan portal wali yang mudah dipantau orang tua.", alt: "Foto ilustrasi siswa SD Indonesia berseragam putih-merah di kelas" },
                { foto: FOTO.smp, kode: "SMP", nama: "Sekolah Menengah Pertama", teks: "Kelas 7–9, jadwal mapel, nilai per komponen, dan SPP per kelas.", alt: "Foto ilustrasi siswa SMP Indonesia berseragam putih-biru mengerjakan tugas" },
                { foto: FOTO.sma, kode: "SMA", nama: "Sekolah Menengah Atas", teks: "Kelas 10–12, rekap nilai dan peringkat, rapor, dan PPDB gelombang.", alt: "Foto ilustrasi siswa SMA Indonesia belajar di ruang kelas modern" },
                { foto: FOTO.hero, kode: "SMK", nama: "Sekolah Menengah Kejuruan", teks: "Rombel per jurusan, jadwal praktik, inventaris bengkel/lab, dan persuratan.", alt: "Foto ilustrasi guru membimbing siswa sekolah kejuruan di kelas" },
              ].map((item, i) => (
                <Reveal key={item.kode} delay={i * 70} className="h-full">
                  <article className="group h-full overflow-hidden rounded-3xl bg-slate-50 ring-1 ring-slate-200/80 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-900/10">
                    <div className="relative h-40 overflow-hidden">
                      <Image src={item.foto} alt={item.alt} fill quality={75} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw" className="object-cover transition duration-700 group-hover:scale-105" />
                      <span className="absolute top-3 left-3 rounded-full bg-blue-700 px-3 py-1 text-xs font-extrabold tracking-wide text-white shadow">{item.kode}</span>
                    </div>
                    <div className="p-5">
                      <h3 className="font-extrabold tracking-tight text-slate-950">{item.nama}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.teks}</p>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
            <Reveal delay={100}>
              <div className="mt-4 flex flex-col items-start justify-between gap-4 rounded-3xl bg-gradient-to-r from-emerald-950 to-emerald-800 p-6 text-white sm:flex-row sm:items-center sm:p-8">
                <div>
                  <p className="text-xs font-extrabold tracking-[0.2em] text-amber-400 uppercase">Segmen Madrasah</p>
                  <h3 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">RA · MI · MTs · MA/MAK — SIM Madrasah</h3>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-emerald-50/90">Sistem yang sama dengan identitas khas madrasah. Sekolah dan madrasah dalam satu yayasan pun bisa dikelola dalam platform yang sama.</p>
                </div>
                <a href="https://sim-madrasah.my.id" className="flex min-h-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-emerald-950 transition hover:bg-amber-400">
                  Kunjungi SIM Madrasah
                </a>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Harga */}
        <section id="harga" className="scroll-mt-24 bg-[linear-gradient(180deg,#eff6ff,#ffffff)]">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
            <Reveal className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-extrabold tracking-[0.2em] text-blue-700 uppercase">Harga Promo</p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Bulanan, ringan untuk mulai</h2>
              <p className="mt-4 leading-relaxed text-slate-600">Tidak perlu membayar tahunan di muka. Harga normal Rp248.000/bulan; 5 sekolah/madrasah pertama mendapat Rp148.000/bulan yang terkunci selama berlangganan tanpa putus. Sudah termasuk fitur inti operasional dan landing page premium.</p>
            </Reveal>
            <Reveal delay={100} className="mx-auto mt-10 max-w-2xl">
              <article className="rounded-[2rem] bg-white p-6 shadow-2xl shadow-blue-900/10 ring-1 ring-blue-100 sm:p-8">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold tracking-[0.2em] text-blue-700 uppercase">Promo 5 Pertama</p>
                    <p className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950 tabular-nums sm:text-5xl">Rp148.000<span className="text-base font-semibold text-slate-500">/bulan</span></p>
                  </div>
                  <span className="rounded-full bg-cyan-50 px-3 py-1.5 text-xs font-extrabold text-cyan-800 ring-1 ring-cyan-200">Semua jenjang</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-slate-500">Harga normal <span className="line-through">Rp248.000/bulan</span> · promo terkunci selama berlangganan tanpa putus</p>
                <ul className="mt-6 grid gap-3 text-sm leading-relaxed text-slate-700 sm:grid-cols-2">
                  {["PPDB online per sekolah","Data siswa, guru, kelas & rombel","Absensi, jadwal & jurnal","Pencatatan SPP, kwitansi & kas","Nilai, rapor & portal wali","Landing page premium"].map((item) => (
                    <li key={item} className="flex gap-2"><span aria-hidden="true" className="font-extrabold text-blue-700">✓</span>{item}</li>
                  ))}
                </ul>
                <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-600 ring-1 ring-slate-200">
                  <p><strong className="text-slate-900">Syarat ringkas:</strong> tanpa coba gratis penuh — mulai dengan demo 10 menit, lalu bulan pertama berbayar dengan pendampingan input data. Berhenti kapan pun tanpa denda, berlaku akhir bulan yang sudah dibayar; data dapat diekspor sampai 30 hari setelah berhenti.</p>
                  <p className="mt-2">Pembayaran SPP saat ini pencatatan/persetujuan manual dan WhatsApp berupa antrean manual wa.me — bukan payment gateway atau pengiriman WhatsApp otomatis.</p>
                </div>
                <Link href="/daftar" className="mt-7 flex min-h-12 items-center justify-center rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-blue-700/25 transition hover:bg-blue-800">
                  Daftarkan Sekolah
                </Link>
              </article>
            </Reveal>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-24 bg-white">
          <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
            <Reveal>
              <p className="text-xs font-extrabold tracking-[0.2em] text-blue-700 uppercase">Tanya Jawab</p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Pertanyaan yang sering diajukan</h2>
            </Reveal>
            <div className="mt-8 space-y-3">
              {[
                ["Jenjang apa saja yang didukung?", "Sekolah umum SD, SMP, SMA, SMK dan madrasah RA, MI, MTs, MA/MAK. Operator mengaktifkan jenjang yang dipakai sekolah, jadi admin hanya melihat jenjangnya sendiri."],
                ["Bagaimana PPDB publik bekerja?", "Setiap sekolah memperoleh tautan publik sendiri berbentuk /ppdb/nama-sekolah. Calon wali mengisi formulir tanpa login dan menerima nomor pendaftaran; panitia memverifikasi berkas, mengatur kuota, dan pendaftar yang diterima otomatis menjadi data siswa."],
                ["Apakah data antar sekolah terpisah?", "Ya. Setiap sekolah/madrasah memiliki ruang data terisolasi dan kepala sekolah adalah otoritas tertinggi di lembaganya. Operator platform tidak dapat membuka data siswa, nilai, absensi, atau keuangan tanpa izin bantuan sementara dari Admin/Kepala yang tercatat di audit log."],
                ["Apa bedanya SIM Sekolah dan SIM Madrasah?", "SIM Sekolah adalah brand utama untuk semua sekolah dan madrasah di simsekolahku.my.id. SIM Madrasah adalah segmen khusus madrasah di sim-madrasah.my.id dengan tampilan khas madrasah. Sistem dan fiturnya sama."],
                ["Berapa biayanya?", "Harga normal Rp248.000/bulan. Lima sekolah/madrasah pertama mendapat promo Rp148.000/bulan yang terkunci selama berlangganan tanpa putus, termasuk fitur inti operasional dan landing page premium. Tanpa coba gratis penuh: demo 10 menit, lalu bulan pertama berbayar dengan pendampingan input data. Berhenti kapan pun tanpa denda, berlaku akhir bulan yang sudah dibayar, dan data dapat diekspor sampai 30 hari setelah berhenti."],
              ].map(([tanya, jawab]) => (
                <details key={tanya} className="group rounded-2xl bg-slate-50 ring-1 ring-slate-200/80 open:bg-white open:shadow-lg open:shadow-blue-900/5">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold text-slate-900 [&::-webkit-details-marker]:hidden">
                    {tanya}
                    <span aria-hidden="true" className="shrink-0 text-blue-700 transition group-open:rotate-45">＋</span>
                  </summary>
                  <p className="px-5 pb-5 text-sm leading-relaxed text-slate-600">{jawab}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-white px-4 pb-14 sm:px-6 sm:pb-20">
          <Reveal>
            <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-blue-800 via-indigo-800 to-cyan-700 px-6 py-10 text-white shadow-2xl shadow-blue-900/25 sm:px-10 lg:px-14">
              <div aria-hidden="true" className="pointer-events-none absolute -top-24 right-0 h-64 w-64 rounded-full bg-cyan-400/25 blur-3xl" />
              <div className="relative flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Siap merapikan operasional sekolah?</h2>
                  <p className="mt-3 leading-relaxed text-blue-50/95">Daftarkan sekolah Anda, buat akun admin, dan mulai dari PPDB atau data siswa. Tautan PPDB publik sekolah berbentuk <code className="rounded bg-white/15 px-2 py-0.5 font-mono text-[13px] break-all">/ppdb/nama-sekolah</code>.</p>
                </div>
                <Link href="/daftar" className="flex min-h-12 w-full shrink-0 items-center justify-center rounded-xl bg-white px-7 py-4 text-sm font-extrabold text-blue-900 shadow-xl transition hover:-translate-y-0.5 sm:w-auto">
                  Daftarkan Sekolah Anda
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="bg-slate-950 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xl font-extrabold tracking-tight text-white">SIM <span className="text-cyan-400">Sekolah</span></p>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">Platform Sistem Informasi Manajemen untuk SD, SMP, SMA, SMK, dan madrasah RA–MA/MAK — PPDB, absensi, SPP, nilai dan rapor, serta portal wali, dengan data tiap sekolah terpisah.</p>
          </div>
          <nav aria-label="Tautan cepat">
            <h3 className="text-sm font-extrabold tracking-[0.16em] text-white uppercase">Tautan Cepat</h3>
            <ul className="mt-3 text-sm">
              {MENU.map((item) => (
                <li key={item.href}><Link href={item.href} className="flex min-h-11 items-center hover:text-cyan-300 sm:min-h-0 sm:py-1.5">{item.label}</Link></li>
              ))}
            </ul>
          </nav>
          <div>
            <h3 className="text-sm font-extrabold tracking-[0.16em] text-white uppercase">Segmen</h3>
            <ul className="mt-3 text-sm">
              <li><Link href="/?segmen=umum" className="flex min-h-11 items-center hover:text-cyan-300 sm:min-h-0 sm:py-1.5">Sekolah Umum · SD–SMK</Link></li>
              <li><a href="https://sim-madrasah.my.id" className="flex min-h-11 items-center hover:text-cyan-300 sm:min-h-0 sm:py-1.5">SIM Madrasah · RA–MA/MAK</a></li>
              <li><Link href="#harga" className="flex min-h-11 items-center hover:text-cyan-300 sm:min-h-0 sm:py-1.5">Harga Promo Rp148.000/bulan</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-extrabold tracking-[0.16em] text-white uppercase">Mulai</h3>
            <ul className="mt-3 text-sm">
              <li><Link href="/login" className="flex min-h-11 items-center hover:text-cyan-300 sm:min-h-0 sm:py-1.5">Masuk ke Dashboard</Link></li>
              <li><Link href="/daftar" className="flex min-h-11 items-center hover:text-cyan-300 sm:min-h-0 sm:py-1.5">Daftarkan Sekolah</Link></li>
            </ul>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">Aplikasi: app.simsekolahku.my.id</p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:px-6">
            <p>© {tahun} SIM Sekolah. Seluruh hak cipta dilindungi.</p>
            <p>Foto ilustrasi dari Pexels.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
