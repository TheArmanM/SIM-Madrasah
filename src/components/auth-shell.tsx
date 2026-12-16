import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export function AuthShell({
  judul,
  deskripsi,
  foto,
  fotoAlt,
  tagline,
  children,
  bawah,
}: {
  judul: string;
  deskripsi: string;
  foto: string;
  fotoAlt: string;
  tagline: string;
  children: ReactNode;
  bawah: ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-col lg:grid lg:grid-cols-2">
      {/* Sisi foto: banner di mobile, panel penuh di desktop */}
      <section className="relative h-40 shrink-0 overflow-hidden sm:h-64 lg:h-auto lg:min-h-screen">
        <Image
          src={foto}
          alt={fotoAlt}
          fill
          priority
          quality={75}
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-emerald-950/45 to-emerald-900/20 lg:bg-gradient-to-r lg:from-emerald-950/75 lg:via-emerald-950/35 lg:to-transparent"
        />
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full text-white/[0.06]">
          <defs>
            <pattern id="pola-auth" width="72" height="72" patternUnits="userSpaceOnUse">
              <g fill="none" stroke="currentColor" strokeWidth="1">
                <rect x="22" y="22" width="28" height="28" />
                <rect x="22" y="22" width="28" height="28" transform="rotate(45 36 36)" />
                <circle cx="36" cy="36" r="4" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#pola-auth)" />
        </svg>
        <div className="relative flex h-full flex-col justify-between p-4 text-white sm:p-8 lg:p-12">
          <Link href="/" className="flex w-fit items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-11 w-11 items-center justify-center rounded-b-2xl rounded-t-md bg-gradient-to-br from-amber-300 to-amber-500 font-serif text-sm font-bold text-emerald-950 shadow-lg ring-1 ring-amber-200/60"
            >
              SM
            </span>
            <span>
              <span className="block font-serif text-lg font-semibold leading-tight tracking-[-0.01em]">
                SIM Madrasah
              </span>
              <span className="block text-xs text-emerald-100/80">
                RA · MI · MTs · MA/MAK
              </span>
            </span>
          </Link>
          <div className="hidden max-w-md lg:block">
            <span
              aria-hidden="true"
              className="mb-4 block h-1 w-14 rounded-full bg-gradient-to-r from-amber-300 to-amber-500"
            />
            <p className="font-serif text-[32px] font-semibold leading-[1.18] tracking-[-0.02em]">
              Mengelola Madrasah, Membangun Generasi{" "}
              <span className="text-amber-300">Qurani</span>
            </p>
            <p className="mt-3 text-sm leading-relaxed text-emerald-100/85">
              {tagline}
            </p>
          </div>
        </div>
      </section>

      {/* Sisi formulir */}
      <section className="relative flex flex-1 items-start justify-center overflow-hidden px-4 py-6 sm:items-center sm:px-8 sm:py-10 lg:py-12">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-300/20 blur-3xl"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl"
        />
        <div className="animate-naik relative w-full max-w-md">
          <h1 className="text-2xl font-bold leading-[1.18] tracking-[-0.025em] text-emerald-950 sm:text-3xl tabular-nums">
            {judul}
          </h1>
          <span
            aria-hidden="true"
            className="mt-2.5 block h-1 w-14 rounded-full bg-gradient-to-r from-amber-400 to-amber-500"
          />
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {deskripsi}
          </p>
          <div className="mt-6 rounded-3xl border border-emerald-900/[0.07] bg-white/85 p-5 shadow-[0_18px_48px_-20px_rgba(2,44,34,0.35)] backdrop-blur sm:p-7">
            {children}
          </div>
          <p className="mt-5 text-center text-sm text-slate-600">{bawah}</p>
        </div>
      </section>
    </main>
  );
}
