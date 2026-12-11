/**
 * Skeleton saat halaman admin dimuat: kerangka banner, kartu statistik,
 * dan tabel berdenyut halus agar navigasi terasa instan.
 * Denyut dimatikan untuk prefers-reduced-motion (lihat globals.css).
 */
export default function LoadingAdmin() {
  return (
    <div aria-busy="true" aria-label="Memuat halaman" className="skeleton-denyut">
      <div className="mb-6 h-36 rounded-3xl bg-emerald-900/10 sm:h-40" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-emerald-900/[0.07] bg-white p-4 sm:p-5"
          >
            <div className="h-4 w-24 rounded bg-slate-200" />
            <div className="mt-3 h-9 w-16 rounded bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-2xl border border-emerald-900/[0.07] bg-white p-4 sm:p-5">
        <div className="h-5 w-44 rounded bg-slate-200" />
        <div className="mt-5 space-y-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-4 w-1/4 rounded bg-slate-100" />
              <div className="h-4 w-2/5 rounded bg-slate-100" />
              <div className="h-4 w-1/5 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
