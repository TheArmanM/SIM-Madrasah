import type { ReactNode } from "react";
import { ModalAksi } from "@/components/modal-aksi";

export function PageTitle({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="animate-naik mb-5 sm:mb-6">
      <h1 className="text-2xl font-bold leading-[1.18] tracking-[-0.025em] break-words text-emerald-950 sm:text-[28px] tabular-nums">
        {title}
      </h1>
      <span
        aria-hidden="true"
        className="mt-2 block h-1 w-14 rounded-full bg-gradient-to-r from-amber-400 to-amber-500"
      />
      {description ? (
        <p className="mt-2.5 max-w-3xl text-sm leading-6 text-slate-600">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-emerald-900/[0.07] bg-white p-4 sm:p-5 shadow-[0_2px_16px_-6px_rgba(2,44,34,0.14)] transition-shadow duration-300 hover:shadow-[0_10px_32px_-12px_rgba(2,44,34,0.22)] print:rounded-none print:border-0 print:shadow-none ${className}`}
    >
      {children}
    </section>
  );
}

export function ErrorBanner({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="animate-naik mb-4 flex select-text items-start gap-2.5 rounded-2xl border border-red-200/80 bg-gradient-to-r from-red-50 to-rose-50/60 px-4 py-3 text-sm text-red-800 shadow-sm"
    >
      <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-100 text-xs font-bold text-red-700">
        !
      </span>
      {message}
    </p>
  );
}

export function SuccessBanner({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="status"
      className="animate-naik mb-4 flex select-text items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50 to-teal-50/60 px-4 py-3 text-sm text-emerald-900 shadow-sm"
    >
      <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">
        ✓
      </span>
      {message}
    </p>
  );
}

export const inputClass =
  "w-full rounded-xl border border-slate-300/90 bg-white min-h-11 px-3.5 py-2.5 text-base text-slate-900 sm:text-sm shadow-[inset_0_1px_2px_rgba(2,44,34,0.04)] outline-none transition duration-300 placeholder:text-slate-400 hover:border-emerald-300 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 disabled:bg-slate-50 disabled:text-slate-500";
export const labelClass = "mb-1.5 block text-sm font-semibold leading-5 text-slate-700";
export const buttonClass =
  "inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-900 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition duration-300 hover:-translate-y-px hover:shadow-lg hover:shadow-emerald-900/25 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 active:translate-y-0 disabled:pointer-events-none disabled:opacity-60 print:hidden";

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-3 py-3 text-center" title={text}>
        <span className="inline-flex max-w-full items-center gap-2 align-middle">
          <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="h-4 w-4">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a2 2 0 0 0-2-2H6.5A2.5 2.5 0 0 0 4 4.5Z" />
              <path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
            </svg>
          </span>
          <span className="truncate text-sm text-slate-500">{text}</span>
        </span>
      </td>
    </tr>
  );
}

/**
 * Semua tabel aplikasi memakai aturan sebaris di globals.css
 * (.tabel-sebaris): satu baris data = satu baris teks, teks panjang
 * ellipsis + tooltip, aksi horizontal, detail dibuka sebagai panel
 * melayang. Cetak adalah pengecualian: teks wrap agar terbaca penuh.
 */
export const tableClass = "tabel-sebaris w-full min-w-[34rem] text-left text-sm sm:min-w-0 print:min-w-0 [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-emerald-50/60";
export const thClass =
  "sticky top-0 z-[1] border-b border-emerald-100 bg-emerald-50/95 whitespace-nowrap px-3 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-900 backdrop-blur first:rounded-tl-xl last:rounded-tr-xl print:static print:bg-white";
export const tdClass = "select-text border-b border-slate-100 px-3 py-1.5 align-middle text-slate-800";

/** Badge status berwarna lembut; warna dipilih dari kata kunci status. */
export function StatusBadge({ children }: { children: ReactNode }) {
  const teks = String(children).toLowerCase();
  const warna =
    /(lunas|aktif|hadir|diterima|disetujui|tuntas|baik|selesai|dikembalikan)/.test(teks) &&
    !/(belum|tidak|nonaktif)/.test(teks)
      ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
      : /(belum|terdaftar|menunggu|sebagian|cadangan|izin|sakit|terlambat|dipinjam)/.test(teks)
        ? "bg-amber-50 text-amber-800 ring-amber-200"
        : /(ditolak|alpa|rusak|batal|nonaktif|gagal)/.test(teks)
          ? "bg-red-50 text-red-700 ring-red-200"
          : "bg-slate-100 text-slate-700 ring-slate-200";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${warna}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {children}
    </span>
  );
}

/** Tombol Edit + Hapus sebaris; klik membuka pop up modal berheader/footer. */
export function EditHapus({
  nama,
  jenis,
  idName = "id",
  idValue,
  editAction,
  hapusAction,
  children,
}: {
  nama: string;
  /** Jenis data untuk judul modal, mis. "Siswa" -> "Edit Siswa". */
  jenis?: string;
  idName?: string;
  idValue: string;
  editAction: (formData: FormData) => Promise<void>;
  hapusAction: (formData: FormData) => Promise<void>;
  children: ReactNode;
}) {
  return (
    <div className="inline-flex items-center gap-1.5 print:hidden">
      <ModalAksi
        pemicu="Edit"
        judul={jenis ? `Edit ${jenis}` : "Edit Data"}
        subjudul={nama}
        varian="edit"
        action={editAction}
        labelUtama="Simpan Perubahan"
      >
        <input type="hidden" name={idName} value={idValue} />
        {children}
      </ModalAksi>
      <ModalAksi
        pemicu="Hapus"
        judul={jenis ? `Hapus ${jenis}` : "Hapus Data"}
        subjudul={nama}
        varian="hapus"
        action={hapusAction}
        labelUtama="Ya, Hapus"
      >
        <input type="hidden" name={idName} value={idValue} />
        <label className="flex items-start gap-2.5 rounded-xl border border-red-100 bg-red-50/70 p-3.5 text-sm leading-relaxed text-red-800">
          <input name="konfirmasi" type="checkbox" required className="mt-0.5 h-4 w-4 shrink-0 accent-red-700" />
          Saya yakin menghapus {nama}. Data hilang dari daftar, riwayat
          terkait tetap tersimpan.
        </label>
      </ModalAksi>
    </div>
  );
}
