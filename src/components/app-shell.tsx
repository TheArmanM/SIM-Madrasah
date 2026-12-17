"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

export interface MenuItemShell {
  href: string;
  label: string;
}
export interface MenuGrupShell {
  judul: string;
  items: MenuItemShell[];
}
export interface MembershipShell {
  id: string;
  label: string;
}

const IKON: Record<string, string[]> = {
  "/dashboard": ["M4 4h7v7H4z", "M13 4h7v4h-7z", "M13 10h7v10h-7z", "M4 13h7v7H4z"],
  "/portal": ["M4 4h7v7H4z", "M13 4h7v4h-7z", "M13 10h7v10h-7z", "M4 13h7v7H4z"],
  "/master/tahun-ajaran": [
    "M8 2v4M16 2v4M3 9h18",
    "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
  ],
  "/master/jenjang": ["m12 4 10 5-10 5L2 9Z", "M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5", "M22 9v5"],
  "/master/mata-pelajaran": [
    "M2 5c3-1.5 6-1.5 10 1 4-2.5 7-2.5 10-1v14c-3-1.5-6-1.5-10 1-4-2.5-7-2.5-10-1Z",
    "M12 6v14",
  ],
  "/master/guru": [
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
    "M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  ],
  "/master/siswa": [
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  ],
  "/jadwal": ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z", "M12 6v6l4 2"],
  "/absensi/siswa": ["M9 11l3 3 8-8", "M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"],
  "/absensi/guru": ["M9 11l3 3 8-8", "M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"],
  "/jurnal": ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"],
  "/kalender": [
    "M8 2v4M16 2v4M3 9h18",
    "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
    "m9 16 2 2 4-4",
  ],
  "/nilai": ["M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z", "M8.5 14 7 22l5-3 5 3-1.5-8"],
  "/rapor": ["M6 2h12v20l-2-1.5L14 22l-2-1.5L10 22l-2-1.5L6 22Z", "M9 7h6M9 11h6M9 15h4"],
  "/ppdb": ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"],
  "/keuangan": [
    "M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z",
    "M3 10h18",
  ],
  "/perpustakaan": [
    "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 0 4 4.5Z",
    "M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  ],
  "/inventaris": ["M21 8 12 3 3 8v8l9 5 9-5Z", "m3 8 9 5 9-5", "M12 13v8"],
  "/persuratan": ["M4 6h16v12H4z", "m4 7 8 6 8-6"],
  "/pengumuman": ["m3 11 18-5v12L3 14Z", "M11.6 16.8a3 3 0 1 1-5.8-1.6"],
  "/notifikasi": [
    "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9",
    "M10.3 21a1.9 1.9 0 0 0 3.4 0",
  ],
  "/laporan": ["M3 3v18h18", "M8 17v-6M13 17V7M18 17v-9"],
  "/pengguna": [
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
    "M19 8v6M22 11h-6",
  ],
  "/audit": ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z", "M12 8v4l3 3"],
  "/akun": ["M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2", "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"],
  "/privasi-data": ["M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3Z", "M9.5 12l2 2 3.5-4"],
  "/operator": ["M3 21h18", "M5 21V7l7-4 7 4v14", "M9 21v-6h6v6"],
  "/berkas": [
    "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z",
    "M14 2v6h6",
    "m9 15 2 2 4-4",
  ],
  "/notifikasi-whatsapp": [
    "M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.4A8.5 8.5 0 1 1 21 11.5Z",
    "M8.5 10.5c.5 2 3 4.5 5 5l1.5-1.5 2.5 1c-.5 1.5-2 2-3.5 1.5-4-1-7.5-4.5-8.5-8.5C5 6.5 5.5 5 7 4.5l1 2.5Z",
  ],
  "/keuangan/pembayaran-demo": [
    "M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z",
    "M3 10h18",
    "M7 15h4",
  ],
  "/domain-khusus": [
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
    "M3 12h18",
    "M12 3a15 15 0 0 1 0 18",
    "M12 3a15 15 0 0 0 0 18",
  ],
  "/cbt": ["M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 0 4 4.5Z", "m9 12 2 2 4-4"],
  "/lms": ["M2 5c3-1.5 6-1.5 10 1 4-2.5 7-2.5 10-1v14c-3-1.5-6-1.5-10 1-4-2.5-7-2.5-10-1Z", "M12 6v14"],
  "/landing": [
    "M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z",
    "M3 9h18",
    "m8 15 2.5-2.5L13 15l3-3 2 2",
  ],
};

function Ikon({ href, className = "h-[18px] w-[18px]" }: { href: string; className?: string }) {
  const paths = IKON[href] ?? IKON["/dashboard"];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${className} shrink-0`}
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

function PolaSidebar() {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full text-white/[0.045]">
      <defs>
        <pattern id="pola-sidebar" width="72" height="72" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1">
            <rect x="22" y="22" width="28" height="28" />
            <rect x="22" y="22" width="28" height="28" transform="rotate(45 36 36)" />
            <circle cx="36" cy="36" r="4" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#pola-sidebar)" />
    </svg>
  );
}

function inisial(nama: string): string {
  return nama
    .split(/\s+/)
    .slice(0, 2)
    .map((k) => k[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppShell({
  tema,
  brandNama,
  satuan,
  grupMenu,
  madrasahNama,
  tahunAjaran,
  nama,
  email,
  peran,
  belumDibaca,
  memberships,
  membershipAktifId,
  gantiMadrasahAction,
  logoutAction,
  children,
}: {
  tema: "sekolah" | "madrasah";
  brandNama: string;
  satuan: string;
  grupMenu: MenuGrupShell[];
  madrasahNama: string;
  tahunAjaran: string | null;
  nama: string;
  email: string;
  peran: string;
  belumDibaca: number;
  memberships: MembershipShell[];
  membershipAktifId: string | null;
  gantiMadrasahAction: (formData: FormData) => Promise<void>;
  logoutAction: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawer]);

  // Tabel sebaris: sel yang teksnya terpotong ellipsis diberi tooltip
  // berisi teks penuh, supaya detail tetap bisa dibaca tanpa baris tinggi.
  useEffect(() => {
    const pasangTooltip = () => {
      document
        .querySelectorAll<HTMLElement>(".tabel-sebaris td, .tabel-sebaris th")
        .forEach((sel) => {
          const teks = (sel.textContent ?? "").replace(/\s+/g, " ").trim();
          if (teks && sel.scrollWidth > sel.clientWidth + 1) {
            sel.title = teks;
          } else if (sel.title === teks) {
            sel.removeAttribute("title");
          }
        });
    };
    pasangTooltip();
    window.addEventListener("resize", pasangTooltip);

    // Pop up aksi tabel (Edit/Hapus/Unggah): klik backdrop atau Esc menutup.
    const klikLuar = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      document
        .querySelectorAll<HTMLDetailsElement>(".tabel-sebaris td details[open]")
        .forEach((d) => {
          const panel = d.querySelector(":scope > form, :scope > div");
          const pemicu = d.querySelector(":scope > summary");
          if (
            panel &&
            !panel.contains(target) &&
            pemicu &&
            !pemicu.contains(target)
          ) {
            d.open = false;
          }
        });
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      document
        .querySelectorAll<HTMLDetailsElement>(".tabel-sebaris td details[open]")
        .forEach((d) => {
          d.open = false;
        });
    };
    document.addEventListener("click", klikLuar);
    document.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("resize", pasangTooltip);
      document.removeEventListener("click", klikLuar);
      document.removeEventListener("keydown", esc);
    };
  }, [pathname]);

  const semuaItem = grupMenu.flatMap((g) => g.items);
  const aktif = semuaItem
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];

  const isiSidebar = (idSuffix: string) => (
    <div className="relative flex h-full flex-col">
      <PolaSidebar />
      <div className="relative border-b border-white/10 px-5 pb-5 pt-6">
        <Link href="/" className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-b-2xl rounded-t-md bg-gradient-to-br from-amber-300 to-amber-500 font-serif text-sm font-bold text-emerald-950 shadow-lg shadow-black/25 ring-1 ring-amber-200/60"
          >
            {tema === "madrasah" ? "SM" : "SS"}
          </span>
          <span className="min-w-0">
            <span className="block font-serif text-lg font-semibold leading-tight tracking-[-0.01em]">
              {brandNama}
            </span>
            <span className="block truncate text-xs text-emerald-200/80">{madrasahNama}</span>
          </span>
        </Link>
      </div>

      {memberships.length > 1 ? (
        <form action={gantiMadrasahAction} className="relative border-b border-white/10 px-4 py-3">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-emerald-200/70" htmlFor={`pemilih-madrasah-${idSuffix}`}>
            Pindah {satuan === "madrasah" ? "Madrasah" : satuan === "sekolah" ? "Sekolah" : "Sekolah/Madrasah"}
          </label>
          <div className="flex gap-2">
            <select
              id={`pemilih-madrasah-${idSuffix}`}
              name="membershipId"
              defaultValue={membershipAktifId ?? memberships[0].id}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/10 px-2.5 py-2 text-base sm:min-h-0 sm:text-sm text-emerald-50 outline-none backdrop-blur transition focus:border-amber-300/70 focus:ring-2 focus:ring-amber-300/30 [&>option]:text-slate-900"
            >
              {memberships.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="min-h-11 shrink-0 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 px-3 py-2 text-sm font-bold sm:min-h-0 text-emerald-950 shadow transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-amber-200"
            >
              Pindah
            </button>
          </div>
        </form>
      ) : null}

      <nav aria-label="Menu utama" className="relative flex-1 space-y-5 overflow-y-auto px-3 py-4 [scrollbar-width:thin]">
        {grupMenu.map((grup) => (
          <div key={grup.judul}>
            <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-200/50">
              {grup.judul}
            </p>
            <ul className="space-y-0.5">
              {grup.items.map((item) => {
                const isAktif = aktif?.href === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setDrawer(false)}
                      aria-current={isAktif ? "page" : undefined}
                      className={`group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] lg:min-h-0 lg:py-2 lg:text-sm transition-all duration-300 focus-visible:outline-2 focus-visible:outline-amber-300 ${
                        isAktif
                          ? "bg-white/12 font-semibold text-white shadow-inner ring-1 ring-white/15 backdrop-blur"
                          : "text-emerald-100/85 hover:translate-x-0.5 hover:bg-white/[0.07] hover:text-white"
                      }`}
                    >
                      {isAktif ? (
                        <span aria-hidden="true" className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-amber-300 to-amber-500" />
                      ) : null}
                      <span className={isAktif ? "text-amber-300" : "text-emerald-300/70 transition group-hover:text-amber-200"}>
                        <Ikon href={item.href} />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.href === "/notifikasi" && belumDibaca > 0 ? (
                        <span
                          aria-label={`${belumDibaca} notifikasi belum dibaca`}
                          className="rounded-full bg-gradient-to-br from-amber-300 to-amber-500 px-2 py-0.5 text-[11px] font-bold text-emerald-950 shadow"
                        >
                          {belumDibaca > 99 ? "99+" : belumDibaca}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="relative border-t border-white/10 px-4 py-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-sm font-bold text-white ring-2 ring-amber-300/50"
          >
            {inisial(nama)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{nama}</span>
            <span className="block truncate text-xs text-emerald-200/70">{email}</span>
            <span className="mt-0.5 inline-block rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-amber-200 ring-1 ring-white/10">
              {peran}
            </span>
          </span>
        </div>
        <form action={logoutAction} className="mt-3">
          <button
            type="submit"
            className="min-h-11 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-sm lg:min-h-0 lg:py-2 font-medium transition hover:border-red-300/40 hover:bg-red-500/15 hover:text-red-100 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            Keluar
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div
      data-theme={tema}
      className={`flex min-h-screen ${
        tema === "sekolah"
          ? "bg-[linear-gradient(180deg,#f5f8ff_0%,#eef4ff_45%,#f2fbff_100%)]"
          : ""
      }`}
    >
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-hidden bg-gradient-to-b from-emerald-900 via-emerald-950 to-emerald-950 text-emerald-50 shadow-xl shadow-emerald-950/20 lg:block print:hidden">
        {isiSidebar("desktop")}
      </aside>

      {/* Drawer mobile */}
      <div
        aria-hidden={!drawer}
        className={`fixed inset-0 z-40 bg-emerald-950/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden print:hidden ${
          drawer ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setDrawer(false)}
      />
      <aside
        aria-label="Menu"
        className={`fixed inset-y-0 left-0 z-50 w-[min(18rem,86vw)] overflow-hidden bg-gradient-to-b from-emerald-900 via-emerald-950 to-emerald-950 text-emerald-50 shadow-2xl transition-transform duration-300 ease-out lg:hidden print:hidden ${
          drawer
            ? "translate-x-0"
            : "pointer-events-none invisible -translate-x-full"
        }`}
      >
        <button
          type="button"
          aria-label="Tutup menu"
          onClick={() => setDrawer(false)}
          className="absolute right-3 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-lg transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-amber-300"
        >
          ×
        </button>
        {isiSidebar("mobile")}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-emerald-900/[0.08] bg-white/75 backdrop-blur-xl print:hidden">
          <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6 lg:px-8">
            <button
              type="button"
              aria-label="Buka menu"
              aria-expanded={drawer}
              onClick={() => setDrawer(true)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-emerald-900 shadow-sm transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600 lg:hidden"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5">
                <path d="M4 7h16M4 12h16M4 17h10" />
              </svg>
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700/70">
                {madrasahNama}
                {tahunAjaran ? (
                  <span className="hidden sm:inline">
                    {` · Tahun Ajaran ${tahunAjaran}`}
                  </span>
                ) : null}
              </p>
              <p className="truncate text-base font-bold leading-tight tracking-[-0.02em] text-emerald-950 sm:text-lg">
                {aktif?.label ?? brandNama}
              </p>
            </div>
            <Link
              href="/notifikasi"
              aria-label={
                belumDibaca > 0
                  ? `Notifikasi, ${belumDibaca} belum dibaca`
                  : "Notifikasi"
              }
              className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-emerald-900 shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600"
            >
              <Ikon href="/notifikasi" className="h-5 w-5" />
              {belumDibaca > 0 ? (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 px-1 text-[11px] font-bold text-emerald-950 shadow ring-2 ring-white">
                  {belumDibaca > 99 ? "99+" : belumDibaca}
                </span>
              ) : null}
            </Link>
            <Link
              href="/akun"
              aria-label={`Akun saya, ${nama}`}
              className="flex min-h-11 shrink-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-1.5 sm:pr-3 shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600"
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-emerald-600 to-emerald-800 text-xs font-bold text-white ring-2 ring-amber-300/60"
              >
                {inisial(nama)}
              </span>
              <span className="hidden max-w-32 truncate text-sm font-semibold text-slate-800 sm:block">
                {nama}
              </span>
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8 print:max-w-none print:px-0 print:py-0">
          {children}
        </main>
      </div>
    </div>
  );
}
