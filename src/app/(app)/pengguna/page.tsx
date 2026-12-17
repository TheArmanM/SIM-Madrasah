import { prisma } from "@/lib/prisma";
import type { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { labelRoleTema, type TemaTenant } from "@/lib/tema-tenant";
import { temaSatuanTenant } from "@/lib/tema-server";
import {
  buatPengguna,
  resetKataSandiPengguna,
  tautkanAnakWali,
  toggleAktifPengguna,
  ubahPengguna,
} from "@/app/actions/pengguna";
import {
  buttonClass,
  Card,
  EmptyRow,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  SuccessBanner,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

const selectKecil =
  "rounded-md border border-slate-300 px-2 py-1 text-sm";

/**
 * Role inti tampil lebih dulu; Bendahara & Pustakawan adalah role khusus
 * lanjutan — tetap tersedia (Bendahara dipertahankan untuk petugas
 * keuangan), tetapi tidak ditonjolkan dan hanya dipakai bila memang ada
 * petugasnya.
 */
const ROLE_INTI: Role[] = [
  "ADMIN_MADRASAH",
  "KEPALA_MADRASAH",
  "GURU",
  "TATA_USAHA",
  "SISWA",
  "WALI_MURID",
];
const ROLE_KHUSUS_LANJUTAN: Role[] = ["BENDAHARA", "PUSTAKAWAN"];

function OpsiRole({ tema }: { tema: TemaTenant }) {
  return (
    <>
      <optgroup label="Role inti">
        {ROLE_INTI.map((r) => (
          <option key={r} value={r}>
            {labelRoleTema(r, tema)}
          </option>
        ))}
      </optgroup>
      <optgroup label="Role khusus lanjutan">
        {ROLE_KHUSUS_LANJUTAN.map((r) => (
          <option key={r} value={r}>
            {labelRoleTema(r, tema)} (role khusus lanjutan)
          </option>
        ))}
      </optgroup>
    </>
  );
}

export default async function PenggunaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole(["ADMIN_MADRASAH"], { larangBantuan: true });
  const { tema, satuan } = await temaSatuanTenant(session.madrasahId);
  const madrasahId = session.madrasahId;
  const { error, sukses } = await searchParams;

  const [memberships, siswaList, waliList] = await Promise.all([
    prisma.membership.findMany({
      where: { madrasahId },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      include: {
        user: { select: { nama: true, email: true } },
        siswa: { select: { nama: true } },
        waliMurid: {
          select: { nama: true, siswa: { select: { nama: true } } },
        },
      },
    }),
    prisma.siswa.findMany({
      where: { madrasahId, deletedAt: null, status: "AKTIF" },
      orderBy: { nama: "asc" },
      select: { id: true, nama: true, nis: true },
    }),
    prisma.waliMurid.findMany({
      where: { madrasahId, deletedAt: null },
      orderBy: { nama: "asc" },
      select: {
        id: true,
        nama: true,
        userId: true,
        siswa: { select: { nama: true } },
      },
    }),
  ]);

  return (
    <>
      <PageTitle
        title="Pengguna"
        description="Kelola akun staf, guru, serta akun portal siswa dan wali murid. Akun siswa/wali wajib ditautkan ke data siswa/wali agar portalnya menampilkan data yang benar."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">
            Daftar Pengguna ({memberships.length})
          </h2>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Pengguna</th>
                  <th className={thClass}>Role &amp; Tautan Portal</th>
                  <th className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody>
                {memberships.length === 0 ? (
                  <EmptyRow colSpan={3} text="Belum ada pengguna." />
                ) : (
                  memberships.map((m) => (
                    <tr key={m.id}>
                      <td className={tdClass}>
                        <span className="font-medium">{m.user.nama}</span>
                        <span className="block text-xs text-slate-500">
                          {m.user.email}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {labelRoleTema(m.role, tema)}
                          {m.siswa ? ` · siswa: ${m.siswa.nama}` : ""}
                          {m.waliMurid
                            ? ` · wali dari ${m.waliMurid.siswa.nama}`
                            : ""}
                        </span>
                      </td>
                      <td className={`${tdClass} sel-aksi`}>
                        <form action={ubahPengguna} className="flex flex-wrap items-center gap-2">
                          <input type="hidden" name="membershipId" value={m.id} />
                          <select
                            name="role"
                            defaultValue={m.role}
                            aria-label={`Role ${m.user.nama}`}
                            className={selectKecil}
                          >
                            <OpsiRole tema={tema} />
                          </select>
                          <select
                            name="siswaId"
                            defaultValue={m.siswaId ?? ""}
                            aria-label={`Tautan siswa ${m.user.nama}`}
                            className={selectKecil}
                          >
                            <option value="">— Siswa —</option>
                            {siswaList.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.nama}
                                {s.nis ? ` (${s.nis})` : ""}
                              </option>
                            ))}
                          </select>
                          <select
                            name="waliMuridId"
                            defaultValue={m.waliMuridId ?? ""}
                            aria-label={`Tautan wali ${m.user.nama}`}
                            className={selectKecil}
                          >
                            <option value="">— Wali —</option>
                            {waliList.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.nama} · wali {w.siswa.nama}
                              </option>
                            ))}
                          </select>
                          <button
                            type="submit"
                            className="inline-flex min-h-11 items-center justify-center rounded-md bg-emerald-800 px-3 py-2 text-xs font-semibold text-white sm:min-h-0 sm:px-2 sm:py-1"
                          >
                            Simpan
                          </button>
                        </form>
                        {m.role === "WALI_MURID" ? (
                          <form
                            action={tautkanAnakWali}
                            className="mt-2 flex flex-wrap items-center gap-2"
                          >
                            <input type="hidden" name="membershipId" value={m.id} />
                            <select
                              name="waliMuridId"
                              defaultValue=""
                              aria-label={`Anak tambahan ${m.user.nama}`}
                              className={selectKecil}
                            >
                              <option value="">— Tautkan anak lain —</option>
                              {waliList
                                .filter((w) => !w.userId)
                                .map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.nama} · wali {w.siswa.nama}
                                  </option>
                                ))}
                            </select>
                            <button
                              type="submit"
                              className="inline-flex min-h-11 items-center justify-center rounded-md border border-emerald-800 px-3 py-2 text-xs font-semibold text-emerald-800 sm:min-h-0 sm:px-2 sm:py-1"
                            >
                              Tautkan
                            </button>
                          </form>
                        ) : null}
                      </td>
                      <td className={`${tdClass} sel-aksi`}>
                        <span
                          className={
                            m.isAktif
                              ? "font-medium text-emerald-800"
                              : "font-medium text-red-700"
                          }
                        >
                          {m.isAktif ? "Aktif" : "Nonaktif"}
                        </span>
                        <form action={toggleAktifPengguna} className="mt-1">
                          <input type="hidden" name="membershipId" value={m.id} />
                          <button
                            type="submit"
                            className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 sm:min-h-0 sm:px-2 sm:py-1"
                          >
                            {m.isAktif ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                        </form>
                        {m.userId !== session.userId ? (
                          <form
                            action={resetKataSandiPengguna}
                            className="mt-2 flex flex-wrap items-center gap-2"
                          >
                            <input type="hidden" name="membershipId" value={m.id} />
                            <input
                              name="password"
                              type="password"
                              required
                              minLength={8}
                              placeholder="Kata sandi baru (min. 8)"
                              aria-label={`Kata sandi baru ${m.user.nama}`}
                              className={selectKecil}
                            />
                            <button
                              type="submit"
                              className="inline-flex min-h-11 items-center justify-center rounded-md border border-amber-600 px-3 py-2 text-xs font-semibold text-amber-700 sm:min-h-0 sm:px-2 sm:py-1"
                            >
                              Reset Kata Sandi
                            </button>
                          </form>
                        ) : (
                          <p className="mt-2 text-xs text-slate-500">
                            Ganti kata sandi Anda di menu Akun Saya.
                          </p>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Pengguna nonaktif tidak dapat masuk ke {satuan} ini. Kolom siswa
            hanya dipakai untuk role Siswa dan kolom wali hanya untuk role
            Wali Murid. Bendahara dan Pustakawan adalah role khusus lanjutan:
            gunakan hanya bila memang ada petugasnya.
          </p>
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">
            Buat Akun Pengguna
          </h2>
          <form action={buatPengguna} className="space-y-4">
            <Field label="Nama">
              <input name="nama" required className={inputClass} placeholder="Nama pengguna" />
            </Field>
            <Field label="Email">
              <input
                name="email"
                type="email"
                required
                className={inputClass}
                placeholder="nama@contoh.sch.id"
              />
            </Field>
            <Field label="Kata Sandi Awal (min. 8 karakter)">
              <input
                name="password"
                type="password"
                required
                minLength={8}
                className={inputClass}
              />
            </Field>
            <Field label="Role">
              <select name="role" required className={inputClass} defaultValue="GURU">
                <OpsiRole tema={tema} />
              </select>
            </Field>
            <Field label="Tautkan ke Siswa (untuk role Siswa)">
              <select name="siswaId" className={inputClass} defaultValue="">
                <option value="">— Pilih siswa —</option>
                {siswaList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                    {s.nis ? ` (${s.nis})` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tautkan ke Wali Murid (untuk role Wali Murid)">
              <select name="waliMuridId" className={inputClass} defaultValue="">
                <option value="">— Pilih wali murid —</option>
                {waliList.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.nama} · wali {w.siswa.nama}
                  </option>
                ))}
              </select>
            </Field>
            <button type="submit" className={buttonClass}>
              Buat Akun
            </button>
          </form>
          <p className="mt-4 text-xs text-slate-500">
            Sampaikan email dan kata sandi awal kepada pengguna secara aman;
            mereka masuk lewat halaman login dan akun siswa/wali langsung
            diarahkan ke portal.
          </p>
        </Card>
      </div>
    </>
  );
}
