/** Skeleton portal siswa/wali saat data dimuat. */
export default function LoadingPortal() {
  return (
    <div aria-busy="true" aria-label="Memuat portal" className="skeleton-denyut">
      <div className="mb-6 h-32 rounded-3xl bg-emerald-900/10" />
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-emerald-900/[0.07] bg-white p-4 sm:p-5"
          >
            <div className="h-5 w-36 rounded bg-slate-200" />
            <div className="mt-4 space-y-3">
              <div className="h-4 w-full rounded bg-slate-100" />
              <div className="h-4 w-4/5 rounded bg-slate-100" />
              <div className="h-4 w-3/5 rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
