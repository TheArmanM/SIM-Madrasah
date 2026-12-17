"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

/**
 * Pop up modal aksi tabel (Edit / Hapus / Unggah Foto / aksi lain).
 *
 * - Pemicu berupa tombol ringkas sebaris di kolom Aksi; saat modal
 *   terbuka tombol pemicu TIDAK ikut tampil melayang di atas modal.
 * - Modal dirender lewat portal ke <body> agar bebas dari aturan
 *   tabel sebaris (nowrap/ellipsis/inline-flex) dan baris tabel
 *   tetap satu baris. Tema sekolah/madrasah diteruskan dari pemicu.
 * - Header jelas + tombol Tutup (×), footer sticky Batal + tombol
 *   utama selalu terlihat, isi form scroll internal.
 * - Esc / klik backdrop menutup, fokus awal masuk modal, Tab
 *   berputar di dalam modal, fokus kembali ke pemicu saat tutup.
 */
export function ModalAksi({
  pemicu,
  judul,
  subjudul,
  varian = "edit",
  action,
  labelUtama,
  formIdUtama,
  children,
}: {
  /** Teks tombol pemicu sebaris di tabel, mis. "Edit". */
  pemicu: string;
  /** Judul header modal, mis. "Edit Siswa". */
  judul: string;
  /** Keterangan kecil di bawah judul, mis. nama data. */
  subjudul?: string;
  varian?: "edit" | "hapus" | "unggah";
  /** Server action form modal. Kosongkan bila form ada di children. */
  action?: (formData: FormData) => Promise<void>;
  /** Label tombol utama footer, mis. "Simpan Perubahan". */
  labelUtama: string;
  /** Id form di children yang disubmit tombol utama footer. */
  formIdUtama?: string;
  children: ReactNode;
}) {
  const [terbuka, setTerbuka] = useState(false);
  const [tema, setTema] = useState<string | undefined>(undefined);
  const pemicuRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const judulId = useId();

  const tutup = useCallback(() => {
    setTerbuka(false);
    // Fokus kembali ke pemicu setelah kunci scroll dilepas dan posisi
    // halaman dipulihkan; preventScroll agar browser tidak menggeser
    // halaman ke tombol pemicu (penyebab posisi scroll berubah).
    requestAnimationFrame(() => {
      pemicuRef.current?.focus({ preventScroll: true });
    });
  }, []);

  useEffect(() => {
    if (!terbuka) return;
    // Kunci scroll halaman belakang tanpa mengubah posisinya:
    // body dipasang fixed pada posisi scroll saat ini, lalu posisi
    // dipulihkan persis saat modal ditutup. Sekadar overflow:hidden
    // masih membuat halaman belakang ikut kegeser/ter-reset di HP.
    const posisiScroll = window.scrollY;
    const gayaAsli = {
      overflow: document.body.style.overflow,
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width,
    };
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${posisiScroll}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";

    // Fokus awal: field pertama, atau tombol Tutup bila tidak ada field.
    const dialog = dialogRef.current;
    const fieldPertama = dialog?.querySelector<HTMLElement>(
      'input:not([type="hidden"]):not([type="checkbox"]), select, textarea',
    );
    (fieldPertama ??
      dialog?.querySelector<HTMLElement>("[data-tutup-modal]"))?.focus();

    const tombol = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        tutup();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const dapatFokus = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (dapatFokus.length === 0) return;
      const pertama = dapatFokus[0];
      const terakhir = dapatFokus[dapatFokus.length - 1];
      if (e.shiftKey && document.activeElement === pertama) {
        e.preventDefault();
        terakhir.focus();
      } else if (!e.shiftKey && document.activeElement === terakhir) {
        e.preventDefault();
        pertama.focus();
      }
    };
    document.addEventListener("keydown", tombol);
    return () => {
      document.body.style.overflow = gayaAsli.overflow;
      document.body.style.position = gayaAsli.position;
      document.body.style.top = gayaAsli.top;
      document.body.style.left = gayaAsli.left;
      document.body.style.right = gayaAsli.right;
      document.body.style.width = gayaAsli.width;
      window.scrollTo({ top: posisiScroll, behavior: "instant" as ScrollBehavior });
      document.removeEventListener("keydown", tombol);
    };
  }, [terbuka, tutup]);

  const kelasPemicu =
    varian === "hapus"
      ? "border-red-200 bg-red-50/60 text-red-700 hover:bg-red-100 focus-visible:outline-red-500"
      : "border-emerald-200 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-100 focus-visible:outline-emerald-600";
  const kelasUtama =
    varian === "hapus"
      ? "from-red-600 to-red-800 shadow-red-900/20 focus-visible:outline-red-600"
      : "from-emerald-700 to-emerald-900 shadow-emerald-900/20 focus-visible:outline-emerald-700";

  const isi = (
    <>
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="min-w-0">
          <h2
            id={judulId}
            className="truncate text-base font-bold tracking-[-0.01em] text-slate-900"
          >
            {judul}
          </h2>
          {subjudul ? (
            <p className="mt-0.5 truncate text-sm text-slate-500">{subjudul}</p>
          ) : null}
        </div>
        <button
          type="button"
          data-tutup-modal
          onClick={tutup}
          aria-label={`Tutup ${judul}`}
          className="-mr-1.5 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl leading-none text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-600"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="min-h-0 flex-1 touch-pan-y space-y-3.5 overflow-y-auto overscroll-contain px-5 py-4 [scrollbar-width:thin]">
        {children}
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 bg-white px-5 py-3.5">
        <button
          type="button"
          onClick={tutup}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-600"
        >
          Batal
        </button>
        <button
          type="submit"
          form={formIdUtama}
          className={`inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-br px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 ${kelasUtama}`}
        >
          {labelUtama}
        </button>
      </div>
    </>
  );

  const kelasPanel =
    "flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col overflow-hidden overscroll-contain rounded-2xl bg-white text-left shadow-2xl shadow-emerald-950/30 ring-1 ring-slate-900/5 animate-naik sm:max-h-[min(88dvh,46rem)]";

  return (
    <>
      <button
        ref={pemicuRef}
        type="button"
        aria-haspopup="dialog"
        onClick={(e) => {
          setTema(
            e.currentTarget.closest("[data-theme]")?.getAttribute("data-theme") ??
              undefined,
          );
          setTerbuka(true);
        }}
        className={`flex min-h-11 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-center text-sm font-semibold transition focus-visible:outline-2 sm:min-h-9 sm:text-xs ${kelasPemicu}`}
      >
        {pemicu}
      </button>
      {terbuka
        ? createPortal(
            <div
              data-theme={tema}
              className="fixed inset-0 z-[90] flex touch-none items-center justify-center overscroll-contain bg-emerald-950/45 p-3 backdrop-blur-[2px] sm:p-4"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) tutup();
              }}
            >
              <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={judulId}
                className={kelasPanel}
              >
                {action ? (
                  <form action={action} className="flex min-h-0 flex-1 flex-col">
                    {isi}
                  </form>
                ) : (
                  <div className="flex min-h-0 flex-1 flex-col">{isi}</div>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
