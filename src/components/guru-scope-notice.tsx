import type { GuruScope } from "@/lib/guru-scope";

/**
 * Pemberitahuan batas akses Guru: tampil bila akun belum ditautkan,
 * belum punya pengampu/wali, atau hanya wali tanpa mapel ampuan.
 * Daftar di halaman tetap kosong sesuai scope (tidak bocor).
 */
export function GuruScopeNotice({ scope }: { scope: GuruScope }) {
  if (!scope.pesanKosong) return null;
  return (
    <p
      role="status"
      className="animate-naik mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900"
    >
      <strong className="font-semibold">Kelasmu belum diatur. </strong>
      {scope.pesanKosong}
    </p>
  );
}

/** Pilihan pasangan rombel+mapel ampuan untuk form Guru (jurnal/nilai/CBT/LMS). */
export function OpsiPasanganAmpuan({ scope }: { scope: GuruScope }) {
  return (
    <>
      <option value="">— Pilih kelas &amp; mata pelajaran ampuan —</option>
      {scope.pengampu.map((p) => (
        <option
          key={`${p.rombelId}::${p.mataPelajaranId}`}
          value={`${p.rombelId}::${p.mataPelajaranId}`}
        >
          {p.labelRombel ?? p.namaRombel ?? "Rombel"} — {p.namaMapel ?? "Mata pelajaran"}
        </option>
      ))}
    </>
  );
}
