import Link from "next/link";

export default function Beranda() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 text-center">
      <p className="mb-3 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
        RA · MI · MTs · MA/MAK
      </p>
      <h1 className="text-4xl font-bold text-emerald-950">SIM Madrasah</h1>
      <p className="mt-4 max-w-xl text-slate-600">
        Sistem Informasi Manajemen Madrasah multi-tenant. Setiap madrasah
        memiliki akun dan datanya sendiri yang terisolasi: akademik, absensi,
        nilai, PPDB, keuangan, dan lainnya, dibangun bertahap. Calon wali murid
        mendaftar PPDB lewat tautan publik madrasah masing-masing
        (/ppdb/nama-madrasah).
      </p>
      <div className="mt-8 flex gap-3">
        <Link
          href="/login"
          className="rounded-lg bg-emerald-700 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800"
        >
          Masuk
        </Link>
        <Link
          href="/daftar"
          className="rounded-lg border border-emerald-700 px-5 py-2.5 font-semibold text-emerald-800 hover:bg-emerald-50"
        >
          Daftarkan Madrasah
        </Link>
      </div>
    </main>
  );
}
