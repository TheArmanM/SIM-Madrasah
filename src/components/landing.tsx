"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/* ---------- util ---------- */

export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

function useInView<T extends HTMLElement>(threshold = 0.15) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -40px 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, inView };
}

/* ---------- reveal saat scroll ---------- */

export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const { ref, inView } = useInView<HTMLDivElement>();
  const reduced = usePrefersReducedMotion();
  const shown = reduced || inView;
  return (
    <div
      ref={ref}
      style={{ transitionDelay: reduced ? "0ms" : `${delay}ms` }}
      className={`${className} transition-all duration-700 ease-out will-change-transform ${
        shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
      }`}
    >
      {children}
    </div>
  );
}

/* ---------- pola geometris Islami tipis ---------- */

export function PolaIslami({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    >
      <defs>
        <pattern
          id="pola-bintang"
          width="72"
          height="72"
          patternUnits="userSpaceOnUse"
        >
          <g fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="22" y="22" width="28" height="28" />
            <rect
              x="22"
              y="22"
              width="28"
              height="28"
              transform="rotate(45 36 36)"
            />
            <circle cx="36" cy="36" r="4" />
            <circle cx="0" cy="0" r="3" />
            <circle cx="72" cy="0" r="3" />
            <circle cx="0" cy="72" r="3" />
            <circle cx="72" cy="72" r="3" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#pola-bintang)" />
    </svg>
  );
}

/* ---------- navigasi sticky kaca ---------- */

export function NavKaca({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={`sticky top-0 z-50 border-b transition-all duration-500 ${
        scrolled
          ? "border-emerald-900/10 bg-white/80 shadow-[0_8px_30px_-12px_rgba(6,40,30,0.35)] backdrop-blur-xl"
          : "border-transparent bg-white"
      }`}
    >
      {children}
    </header>
  );
}

/* ---------- menu mobile landing ---------- */

export function MenuMobile({
  items,
}: {
  items: { label: string; href: string }[];
}) {
  const [terbuka, setTerbuka] = useState(false);
  return (
    <div className="relative lg:hidden">
      <button
        type="button"
        aria-label={terbuka ? "Tutup menu" : "Buka menu"}
        aria-expanded={terbuka}
        onClick={() => setTerbuka((v) => !v)}
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-900/15 bg-white text-emerald-950 shadow-sm transition hover:bg-emerald-50 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5">
          {terbuka ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" />}
        </svg>
      </button>
      {terbuka ? (
        <nav
          aria-label="Menu utama"
          className="animate-tab-masuk absolute top-[calc(100%+0.75rem)] right-0 z-50 w-56 overflow-hidden rounded-2xl bg-white p-2 shadow-2xl ring-1 ring-emerald-900/10"
        >
          {items.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setTerbuka(false)}
              className="flex min-h-11 items-center rounded-xl px-4 text-[15px] font-semibold text-emerald-950 transition hover:bg-emerald-50 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
            >
              {item.label}
            </a>
          ))}
        </nav>
      ) : null}
    </div>
  );
}

/* ---------- hero slideshow ---------- */

export function HeroSlideshow({
  fotos,
}: {
  fotos: { src: string; alt: string }[];
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (paused || reduced || fotos.length < 2) return;
    const id = window.setInterval(
      () => setIndex((i) => (i + 1) % fotos.length),
      5000,
    );
    return () => window.clearInterval(id);
  }, [paused, reduced, fotos.length]);

  return (
    <div
      className="absolute inset-0"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {fotos.map((foto, i) => (
        <Image
          key={foto.src}
          src={foto.src}
          alt={i === index ? foto.alt : ""}
          aria-hidden={i !== index}
          fill
          priority={i === 0}
          loading={i === 0 ? undefined : "lazy"}
          quality={75}
          sizes="100vw"
          className={`object-cover transition-all ease-out ${
            reduced ? "duration-300" : "duration-[1400ms]"
          } ${i === index ? "scale-100 opacity-100" : "scale-[1.04] opacity-0"}`}
        />
      ))}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-emerald-950/90 via-emerald-950/65 to-emerald-950/15"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-emerald-950/50 to-transparent"
      />
      <div className="absolute right-2 bottom-20 z-20 flex sm:right-8 sm:bottom-24">
        {fotos.map((foto, i) => (
          <button
            key={foto.src}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Tampilkan foto hero ${i + 1}`}
            aria-current={i === index}
            className="flex h-11 items-center justify-center px-1.5 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
          >
            <span
              aria-hidden="true"
              className={`h-2 rounded-full transition-all duration-500 ${
                i === index ? "w-8 bg-amber-400" : "w-2 bg-white/50"
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- counter statistik ---------- */

export function Counter({
  target,
  suffix = "",
  label,
}: {
  target: number;
  suffix?: string;
  label: string;
}) {
  const { ref, inView } = useInView<HTMLDivElement>(0.4);
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView || reduced) return;
    const start = performance.now();
    const durasi = 1200;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durasi);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduced, target]);

  return (
    <div ref={ref} className="flex flex-col">
      <dd className="order-1 text-2xl font-extrabold tracking-[-0.035em] text-emerald-900 tabular-nums sm:text-3xl">
        {reduced && inView ? target : value}
        <span className="text-amber-600">{suffix}</span>
      </dd>
      <dt className="order-2 mt-1 text-xs text-slate-500 sm:text-sm">{label}</dt>
    </div>
  );
}

/* ---------- marquee modul ---------- */

export function MarqueeModul({ items }: { items: string[] }) {
  const isi = (ariaHidden: boolean) => (
    <div
      aria-hidden={ariaHidden || undefined}
      className="flex shrink-0 items-center"
    >
      {items.map((item) => (
        <span
          key={item}
          className="flex items-center font-serif text-base font-medium tracking-[-0.01em] whitespace-nowrap text-emerald-900/70 italic sm:text-lg"
        >
          <span className="px-4 sm:px-6">{item}</span>
          <span aria-hidden="true" className="text-amber-500">
            ✦
          </span>
        </span>
      ))}
    </div>
  );
  return (
    <div className="group relative overflow-hidden border-y border-emerald-900/10 bg-[#faf6ec] py-5 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
      <div className="animate-marquee flex w-max group-hover:[animation-play-state:paused]">
        {isi(false)}
        {isi(true)}
      </div>
    </div>
  );
}

/* ---------- preview modul interaktif ---------- */

type TabPreview = {
  id: string;
  label: string;
  judul: string;
  deskripsi: string;
  menu: string[];
  statistik: { label: string; nilai: string }[];
  grafik: { label: string; persen: number }[];
  daftar: { utama: string; keterangan: string; status: string }[];
};

const TABS: TabPreview[] = [
  {
    id: "akademik",
    label: "Akademik",
    judul: "Dashboard Akademik",
    deskripsi:
      "Jadwal hari ini, kehadiran, dan agenda madrasah dalam satu pandangan.",
    menu: ["Dashboard", "Jadwal", "Absensi", "Nilai", "Rapor"],
    statistik: [
      { label: "Siswa Aktif", nilai: "—" },
      { label: "Hadir Hari Ini", nilai: "—" },
      { label: "Rombel", nilai: "—" },
    ],
    grafik: [
      { label: "Sen", persen: 88 },
      { label: "Sel", persen: 92 },
      { label: "Rab", persen: 85 },
      { label: "Kam", persen: 95 },
      { label: "Jum", persen: 90 },
      { label: "Sab", persen: 78 },
    ],
    daftar: [
      {
        utama: "Jadwal pelajaran hari ini",
        keterangan: "Per rombel, guru, dan ruang — tanpa bentrok",
        status: "Terjadwal",
      },
      {
        utama: "Absensi siswa & guru",
        keterangan: "Input massal per rombel dengan rekap status",
        status: "Tercatat",
      },
      {
        utama: "Jurnal mengajar",
        keterangan: "Materi pembelajaran tercatat per pertemuan",
        status: "Terisi",
      },
    ],
  },
  {
    id: "ppdb",
    label: "PPDB",
    judul: "Seleksi PPDB",
    deskripsi:
      "Pendaftar dari tautan publik masuk otomatis, siap diverifikasi panitia.",
    menu: ["Dashboard", "Gelombang", "Pendaftar", "Verifikasi", "Pengumuman"],
    statistik: [
      { label: "Pendaftar", nilai: "—" },
      { label: "Terverifikasi", nilai: "—" },
      { label: "Kuota Terisi", nilai: "—" },
    ],
    grafik: [
      { label: "Gel. 1", persen: 72 },
      { label: "Gel. 2", persen: 48 },
      { label: "Gel. 3", persen: 30 },
      { label: "MA", persen: 64 },
      { label: "MTs", persen: 58 },
      { label: "MI", persen: 41 },
    ],
    daftar: [
      {
        utama: "Formulir publik per madrasah",
        keterangan: "Tautan /ppdb/nama-madrasah tanpa perlu login",
        status: "Terbuka",
      },
      {
        utama: "Checklist berkas",
        keterangan: "KK, akta, ijazah, dan foto terverifikasi satu per satu",
        status: "Diproses",
      },
      {
        utama: "Penerimaan otomatis",
        keterangan: "Pendaftar diterima langsung menjadi data siswa",
        status: "Siap",
      },
    ],
  },
  {
    id: "keuangan",
    label: "Keuangan",
    judul: "Keuangan & SPP",
    deskripsi:
      "Tagihan, pembayaran, tunggakan, dan kas madrasah terpantau transparan.",
    menu: ["Dashboard", "Tagihan", "Pembayaran", "Kwitansi", "Kas"],
    statistik: [
      { label: "Total Tagihan", nilai: "—" },
      { label: "Terbayar", nilai: "—" },
      { label: "Tunggakan", nilai: "—" },
    ],
    grafik: [
      { label: "Jul", persen: 66 },
      { label: "Agu", persen: 74 },
      { label: "Sep", persen: 82 },
      { label: "Okt", persen: 79 },
      { label: "Nov", persen: 88 },
      { label: "Des", persen: 93 },
    ],
    daftar: [
      {
        utama: "Tagihan massal per rombel",
        keterangan: "SPP dan jenis tagihan lain sekali buat untuk sekelas",
        status: "Terbit",
      },
      {
        utama: "Kwitansi berterbilang",
        keterangan: "Nomor kwitansi otomatis, siap cetak",
        status: "Tercetak",
      },
      {
        utama: "Laporan kas",
        keterangan: "Masuk, keluar, dan saldo per periode",
        status: "Seimbang",
      },
    ],
  },
  {
    id: "portal",
    label: "Portal Wali",
    judul: "Portal Siswa & Wali",
    deskripsi:
      "Wali murid melihat nilai, kehadiran, dan tagihan anaknya sendiri.",
    menu: ["Portal Saya", "Nilai", "Kehadiran", "Tagihan", "Pengumuman"],
    statistik: [
      { label: "Rata-rata Nilai", nilai: "—" },
      { label: "Kehadiran", nilai: "—" },
      { label: "Sisa Tagihan", nilai: "—" },
    ],
    grafik: [
      { label: "MTK", persen: 86 },
      { label: "FIQ", persen: 92 },
      { label: "BIN", persen: 88 },
      { label: "BIG", persen: 80 },
      { label: "IPA", persen: 84 },
      { label: "IPS", persen: 90 },
    ],
    daftar: [
      {
        utama: "Nilai & peringkat rombel",
        keterangan: "Nilai akhir, KKM, dan ketuntasan per mata pelajaran",
        status: "Tampil",
      },
      {
        utama: "Notifikasi pengumuman",
        keterangan: "Info madrasah langsung sampai ke akun wali",
        status: "Terkirim",
      },
      {
        utama: "Akses terbatas & aman",
        keterangan: "Wali hanya melihat data anaknya sendiri",
        status: "Terjaga",
      },
    ],
  },
];

export function PreviewModul() {
  const [aktif, setAktif] = useState(TABS[0].id);
  const tab = TABS.find((t) => t.id === aktif) ?? TABS[0];
  const { ref, inView } = useInView<HTMLDivElement>(0.2);
  const reduced = usePrefersReducedMotion();

  return (
    <div ref={ref}>
      <div
        role="tablist"
        aria-label="Pratinjau modul SIM Madrasah"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={t.id === aktif}
            aria-controls={`panel-${t.id}`}
            onClick={() => setAktif(t.id)}
            className={`min-h-11 shrink-0 rounded-full px-5 py-2.5 text-sm font-bold whitespace-nowrap tracking-wide transition-all duration-300 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none ${
              t.id === aktif
                ? "bg-emerald-900 text-white shadow-lg shadow-emerald-900/25"
                : "bg-white text-emerald-900 ring-1 ring-emerald-900/15 hover:-translate-y-0.5 hover:ring-emerald-900/30"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`panel-${tab.id}`}
        aria-labelledby={`tab-${tab.id}`}
        className="relative mt-8"
      >
        <span className="absolute -top-3 right-4 z-10 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-bold tracking-wider text-emerald-950 uppercase shadow">
          Contoh tampilan
        </span>
        <div className="overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-emerald-900/10">
          {/* bilah jendela */}
          <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="ml-3 hidden rounded-md bg-white px-3 py-1 font-mono text-xs text-slate-400 ring-1 ring-slate-200 sm:block">
              app.sim-madrasah.my.id/{tab.id}
            </span>
          </div>
          <div key={tab.id} className="animate-tab-masuk grid sm:grid-cols-[180px_1fr]">
            {/* sidebar mini */}
            <aside className="hidden bg-emerald-950 p-4 sm:block">
              <p className="font-serif text-sm font-semibold tracking-[-0.01em] text-white">
                SIM MADRASAH
              </p>
              <ul className="mt-5 space-y-1.5 text-sm">
                {tab.menu.map((m, i) => (
                  <li
                    key={m}
                    className={`rounded-lg px-3 py-2 transition-colors duration-300 ${
                      i === 0
                        ? "bg-white/10 font-semibold text-amber-300"
                        : "text-emerald-100/70"
                    }`}
                  >
                    {m}
                  </li>
                ))}
              </ul>
            </aside>
            {/* isi */}
            <div className="min-w-0 p-4 sm:p-7">
              <h3 className="font-serif text-xl font-semibold leading-snug tracking-[-0.015em] text-emerald-950 sm:text-2xl">
                {tab.judul}
              </h3>
              <p className="mt-1 text-sm text-slate-500">{tab.deskripsi}</p>

              <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
                {tab.statistik.map((s) => (
                  <div
                    key={s.label}
                    className="rounded-xl bg-[#faf6ec] p-3 ring-1 ring-emerald-900/5 sm:p-4"
                  >
                    <p className="text-xl font-extrabold tracking-[-0.03em] tabular-nums text-emerald-900 sm:text-2xl">
                      {s.nilai}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium tracking-wide text-slate-500 uppercase sm:text-xs">
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>

              {/* grafik batang */}
              <div className="mt-6 rounded-xl ring-1 ring-slate-100">
                <div className="flex h-32 items-end gap-2 px-4 pt-4 sm:gap-3">
                  {tab.grafik.map((g, i) => (
                    <div
                      key={g.label}
                      className="flex flex-1 flex-col items-center gap-2"
                    >
                      <div className="flex h-24 w-full items-end">
                        <div
                          style={{
                            height:
                              inView || reduced ? `${g.persen}%` : "4%",
                            transitionDelay: reduced ? "0ms" : `${i * 70}ms`,
                          }}
                          className={`w-full rounded-t-md transition-all duration-700 ease-out ${
                            i === tab.grafik.length - 1
                              ? "bg-gradient-to-t from-amber-600 to-amber-400"
                              : "bg-gradient-to-t from-emerald-900 to-emerald-600"
                          }`}
                        />
                      </div>
                      <span className="pb-3 text-[11px] font-medium text-slate-400">
                        {g.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <ul className="mt-5 divide-y divide-slate-100">
                {tab.daftar.map((d) => (
                  <li
                    key={d.utama}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3"
                  >
                    <span>
                      <span className="block text-sm font-semibold text-emerald-950">
                        {d.utama}
                      </span>
                      <span className="block text-xs text-slate-500 sm:text-sm">
                        {d.keterangan}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-100">
                      {d.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- FAQ accordion ---------- */

export function Faq({ items }: { items: { tanya: string; jawab: string }[] }) {
  const [terbuka, setTerbuka] = useState<number | null>(0);
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const open = terbuka === i;
        return (
          <div
            key={item.tanya}
            className={`overflow-hidden rounded-xl bg-white ring-1 transition-shadow duration-300 ${
              open
                ? "shadow-lg ring-emerald-900/15"
                : "shadow-sm ring-emerald-900/10"
            }`}
          >
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`faq-panel-${i}`}
              id={`faq-tombol-${i}`}
              onClick={() => setTerbuka(open ? null : i)}
              className="flex min-h-11 w-full items-center justify-between gap-4 px-5 py-4 text-left focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none sm:px-6"
            >
              <span className="font-serif text-base font-semibold leading-snug text-emerald-950 sm:text-lg">
                {item.tanya}
              </span>
              <span
                aria-hidden="true"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-900 ring-1 ring-emerald-100 transition-transform duration-500 ${
                  open ? "rotate-180" : ""
                }`}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </span>
            </button>
            <div
              id={`faq-panel-${i}`}
              role="region"
              aria-labelledby={`faq-tombol-${i}`}
              className="grid transition-all duration-500 ease-out"
              style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
            >
              <div className="overflow-hidden">
                <p className="px-5 pb-5 text-[15px] leading-relaxed text-slate-600 sm:px-6 sm:text-base">
                  {item.jawab}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- tombol kembali ke atas ---------- */

export function TombolKeAtas() {
  const [tampil, setTampil] = useState(false);
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    const onScroll = () => setTampil(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button
      type="button"
      aria-label="Kembali ke atas"
      onClick={() =>
        window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" })
      }
      className={`fixed right-4 bottom-4 z-50 flex h-12 w-12 sm:right-5 sm:bottom-5 items-center justify-center rounded-full bg-emerald-900 text-white shadow-xl ring-1 ring-white/20 transition-all duration-500 hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none ${
        tampil
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m18 15-6-6-6 6" />
      </svg>
    </button>
  );
}
