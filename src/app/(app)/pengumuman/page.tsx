import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { formatTanggal } from "@/lib/kegiatan";
import {
  ROLE_BUAT_PENGUMUMAN,
  TARGET_LABEL,
  TARGET_LIST,
  targetUntukRole,
} from "@/lib/notifikasi";
import {
  buatPengumuman,
  toggleAktifPengumuman,
  ubahPengumuman,
} from "@/app/actions/komunikasi";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  SuccessBanner,
} from "@/components/ui";

export default async function PengumumanPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireTenant();
  const madrasahId = session.madrasahId;
  const { error, sukses } = await searchParams;
  const bisaBuat = ROLE_BUAT_PENGUMUMAN.includes(session.role);

  // Pembuat (admin/TU/kepala) melihat semua termasuk nonaktif;
  // role lain hanya pengumuman aktif sesuai targetnya.
  const daftar = await prisma.pengumuman.findMany({
    where: bisaBuat
      ? { madrasahId }
      : {
          madrasahId,
          isAktif: true,
          target: { in: targetUntukRole(session.role) },
        },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { dibuatOleh: { select: { nama: true } } },
  });

  return (
    <>
      <PageTitle
        title="Pengumuman"
        description={
          bisaBuat
            ? "Buat pengumuman untuk guru, siswa, atau wali murid; penerima otomatis mendapat notifikasi."
            : "Pengumuman madrasah untuk Anda."
        }
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />

      <div className={bisaBuat ? "grid gap-4 sm:gap-6 xl:grid-cols-[1fr_360px]" : ""}>
        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">
            Daftar Pengumuman ({daftar.length})
          </h2>
          {daftar.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada pengumuman.</p>
          ) : (
            <ul className="space-y-5">
              {daftar.map((p) => (
                <li key={p.id} className="border-b border-slate-100 pb-4 last:border-0">
                  <p className="font-semibold text-slate-900">
                    {p.judul}
                    {!p.isAktif ? (
                      <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                        Nonaktif
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Untuk {TARGET_LABEL[p.target]} · {p.dibuatOleh.nama} ·{" "}
                    {formatTanggal(p.createdAt)}
                  </p>
                  <p className="mt-2 whitespace-pre-line text-sm text-slate-700">
                    {p.isi}
                  </p>
                  {bisaBuat ? (
                    <details className="mt-2">
                      <summary className="inline-flex min-h-11 items-center justify-center cursor-pointer rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 inline-block sm:min-h-0 sm:px-2 sm:py-1">
                        Edit Pengumuman
                      </summary>
                      <form action={ubahPengumuman} className="mt-2 max-w-md space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <input type="hidden" name="pengumumanId" value={p.id} />
                        <Field label="Judul"><input name="judul" required defaultValue={p.judul} className={inputClass} /></Field>
                        <Field label="Isi Pengumuman"><textarea name="isi" required rows={4} defaultValue={p.isi} className={inputClass} /></Field>
                        <Field label="Target Penerima">
                          <select name="target" required defaultValue={p.target} className={inputClass}>
                            {TARGET_LIST.map((t) => (
                              <option key={t} value={t}>{TARGET_LABEL[t]}</option>
                            ))}
                          </select>
                        </Field>
                        <label className="flex items-center gap-2 text-sm text-slate-700">
                          <input name="isAktif" type="checkbox" defaultChecked={p.isAktif} /> Aktif (tampil untuk penerima)
                        </label>
                        <button type="submit" className={buttonClass}>Simpan Perubahan</button>
                      </form>
                    </details>
                  ) : null}
                  {bisaBuat ? (
                    <form action={toggleAktifPengumuman} className="mt-2">
                      <input type="hidden" name="pengumumanId" value={p.id} />
                      <button
                        type="submit"
                        className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 sm:min-h-0 sm:px-2 sm:py-1"
                      >
                        {p.isAktif ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {bisaBuat ? (
          <Card>
            <h2 className="mb-4 font-semibold text-emerald-950">
              Buat Pengumuman
            </h2>
            <form action={buatPengumuman} className="space-y-4">
              <Field label="Judul">
                <input name="judul" required className={inputClass} placeholder="Contoh: Libur semester" />
              </Field>
              <Field label="Isi Pengumuman">
                <textarea name="isi" required rows={5} className={inputClass} />
              </Field>
              <Field label="Target Penerima">
                <select name="target" required className={inputClass} defaultValue="SEMUA">
                  {TARGET_LIST.map((t) => (
                    <option key={t} value={t}>
                      {TARGET_LABEL[t]}
                    </option>
                  ))}
                </select>
              </Field>
              <button type="submit" className={buttonClass}>
                Terbitkan &amp; Kirim Notifikasi
              </button>
            </form>
          </Card>
        ) : null}
      </div>
    </>
  );
}
