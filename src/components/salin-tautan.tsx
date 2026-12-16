"use client";

import { useState } from "react";

/** Tombol kecil menyalin tautan PPDB publik madrasah. */
export function SalinTautanPPDB({ slug }: { slug: string }) {
  const [tersalin, setTersalin] = useState(false);

  async function salin() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/ppdb/${slug}`,
      );
      setTersalin(true);
      window.setTimeout(() => setTersalin(false), 2000);
    } catch {
      setTersalin(false);
    }
  }

  return (
    <button
      type="button"
      onClick={salin}
      className="inline-flex min-h-8 shrink-0 items-center rounded-lg border border-emerald-200 bg-emerald-50/70 px-2 py-1 text-[11px] font-semibold text-emerald-900 transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-600"
      aria-label={`Salin tautan PPDB ${slug}`}
    >
      {tersalin ? "Tersalin ✓" : "Salin tautan"}
    </button>
  );
}
