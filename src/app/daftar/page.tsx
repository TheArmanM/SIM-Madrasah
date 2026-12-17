import Link from "next/link";
import { daftarAction } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { buttonClass, ErrorBanner, Field, inputClass } from "@/components/ui";
import { JENJANG_STANDAR } from "@/lib/jenjang";
import { brandDariHost } from "@/lib/host-brand";

export default async function DaftarPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const brand = await brandDariHost();
  const sekolah = brand === "sekolah";
  return (
    <AuthShell
      variant={brand}
      judul="Daftarkan Sekolah/Madrasah"
      deskripsi="Buat akun sekolah/madrasah baru beserta akun adminnya. Pilihan jenjang di bawah adalah pengajuan; jenjang aktif dikonfirmasi Operator Platform."
      foto={sekolah ? "https://images.pexels.com/photos/35865718/pexels-photo-35865718.jpeg?auto=compress&cs=tinysrgb&w=1200" : "https://images.pexels.com/photos/17502790/pexels-photo-17502790.jpeg?auto=compress&cs=tinysrgb&w=1200"}
      fotoAlt={sekolah ? "Foto ilustrasi siswa Indonesia berseragam sekolah umum mengerjakan tugas di kelas" : "Foto ilustrasi siswa Indonesia berpeci membaca Al-Qur'an"}
      tagline="Mulai dalam hitungan menit: PPDB online, jadwal, absensi, nilai, rapor, dan SPP dalam satu platform untuk SD, SMP, SMA, SMK, RA, MI, MTs, dan MA/MAK."
      bawah={
        <>
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className={sekolah ? "font-semibold text-blue-800 underline decoration-cyan-400 decoration-2 underline-offset-4 transition hover:text-blue-950" : "font-semibold text-emerald-800 underline decoration-amber-400 decoration-2 underline-offset-4 transition hover:text-emerald-950"}
          >
            Masuk
          </Link>
        </>
      }
    >
      <ErrorBanner message={error} />
      <form action={daftarAction} className="space-y-4">
        <Field label="Nama Sekolah/Madrasah">
          <input
            name="namaMadrasah"
            required
            className={inputClass}
            placeholder="Contoh: SMP Al-Hikmah atau MTs Al-Hikmah"
          />
        </Field>
        <Field label="Nama Admin">
          <input
            name="namaAdmin"
            required
            autoComplete="name"
            className={inputClass}
            placeholder="Nama penanggung jawab"
          />
        </Field>
        <Field label="Email Admin">
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className={inputClass}
            placeholder="admin@sekolah.sch.id"
          />
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">
            Jenjang yang Diajukan (boleh lebih dari satu)
          </legend>
          <div className="flex flex-wrap gap-4">
            {JENJANG_STANDAR.map((j) => (
              <label key={j.kode} className="flex items-center gap-2 text-sm text-slate-700">
                <input name="jenjang" type="checkbox" value={j.kode} />
                {j.kode} — {j.nama}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Contoh SMP saja cukup centang SMP; MTs saja cukup centang MTs. Jenjang belum aktif
            sebelum dikonfirmasi operator, agar admin tidak melihat jenjang
            yang tidak dipakai.
          </p>
        </fieldset>
        <Field label="Kata Sandi (minimal 8 karakter)">
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            className={inputClass}
            placeholder="••••••••"
          />
        </Field>
        <button type="submit" className={sekolah ? "inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-indigo-800 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-900/20 transition hover:brightness-110" : `${buttonClass} w-full py-3`}>
          Daftar
        </button>
      </form>
    </AuthShell>
  );
}
