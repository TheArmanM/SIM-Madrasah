import type { ReactNode } from "react";

export function PageTitle({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-emerald-950">{title}</h1>
      {description ? (
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      ) : null}
    </div>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      {children}
    </section>
  );
}

export function ErrorBanner({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {message}
    </p>
  );
}

export function SuccessBanner({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
      {message}
    </p>
  );
}

export const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";
export const labelClass = "mb-1 block text-sm font-medium text-slate-700";
export const buttonClass =
  "rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60";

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
      <td colSpan={colSpan} className="px-3 py-6 text-center text-slate-500">
        {text}
      </td>
    </tr>
  );
}

export const tableClass = "w-full text-left text-sm";
export const thClass =
  "border-b border-slate-200 px-3 py-2 font-semibold text-slate-700";
export const tdClass = "border-b border-slate-100 px-3 py-2 text-slate-800";

/** Tombol Edit (form terisi dalam <details>) + Hapus berkonfirmasi checkbox. */
export function EditHapus({
  nama,
  idName = "id",
  idValue,
  editAction,
  hapusAction,
  children,
}: {
  nama: string;
  idName?: string;
  idValue: string;
  editAction: (formData: FormData) => Promise<void>;
  hapusAction: (formData: FormData) => Promise<void>;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <details>
        <summary className="cursor-pointer rounded-md border border-slate-300 px-2 py-1 text-center text-xs font-semibold text-slate-700">
          Edit
        </summary>
        <form
          action={editAction}
          className="mt-2 w-64 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
        >
          <input type="hidden" name={idName} value={idValue} />
          {children}
          <button
            type="submit"
            className="rounded-md bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white"
          >
            Simpan Perubahan
          </button>
        </form>
      </details>
      <details>
        <summary className="cursor-pointer rounded-md border border-red-300 px-2 py-1 text-center text-xs font-semibold text-red-700">
          Hapus
        </summary>
        <form
          action={hapusAction}
          className="mt-2 w-64 space-y-2 rounded-lg border border-red-200 bg-red-50 p-3"
        >
          <input type="hidden" name={idName} value={idValue} />
          <label className="flex items-start gap-2 text-xs text-red-800">
            <input name="konfirmasi" type="checkbox" required className="mt-0.5" />
            Saya yakin menghapus {nama}. Data hilang dari daftar, riwayat
            terkait tetap tersimpan.
          </label>
          <button
            type="submit"
            className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white"
          >
            Ya, Hapus
          </button>
        </form>
      </details>
    </div>
  );
}
