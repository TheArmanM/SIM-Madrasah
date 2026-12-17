import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { buttonClass, ErrorBanner, Field, SuccessBanner, inputClass } from "@/components/ui";
import { brandDariHost } from "@/lib/host-brand";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const { error, sukses } = await searchParams;
  const brand = await brandDariHost();
  const sekolah = brand === "sekolah";
  return (
    <AuthShell
      variant={brand}
      judul="Selamat Datang Kembali"
      deskripsi={sekolah ? "Masuk ke akun sekolah Anda untuk melanjutkan pengelolaan PPDB, akademik, SPP, dan portal wali." : "Masuk ke akun madrasah Anda untuk melanjutkan pengelolaan akademik, keuangan, dan layanan madrasah."}
      foto={sekolah ? "https://images.pexels.com/photos/8617762/pexels-photo-8617762.jpeg?auto=compress&cs=tinysrgb&w=1200" : "https://images.pexels.com/photos/35865722/pexels-photo-35865722.jpeg?auto=compress&cs=tinysrgb&w=1200"}
      fotoAlt={sekolah ? "Foto ilustrasi guru dan siswa Indonesia berseragam sekolah umum belajar di kelas" : "Foto ilustrasi siswi Indonesia berseragam dan berhijab belajar di kelas"}
      tagline={sekolah ? "Satu platform untuk PPDB, absensi, SPP, nilai dan rapor, hingga portal wali — data setiap sekolah terpisah dan aman." : "Satu platform untuk PPDB, akademik, keuangan, perpustakaan, hingga portal wali murid — data setiap madrasah terpisah dan aman."}
      bawah={
        <>
          {sekolah ? "Sekolah Anda belum terdaftar?" : "Madrasah Anda belum terdaftar?"}{" "}
          <Link
            href="/daftar"
            className={sekolah ? "font-semibold text-blue-800 underline decoration-cyan-400 decoration-2 underline-offset-4 transition hover:text-blue-950" : "font-semibold text-emerald-800 underline decoration-amber-400 decoration-2 underline-offset-4 transition hover:text-emerald-950"}
          >
            Daftar di sini
          </Link>
        </>
      }
    >
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <form action={loginAction} className="space-y-4">
        <Field label="Email">
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className={inputClass}
            placeholder={sekolah ? "admin@sekolah.sch.id" : "admin@madrasah.sch.id"}
          />
        </Field>
        <Field label="Kata Sandi">
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={inputClass}
            placeholder="••••••••"
          />
        </Field>
        <button type="submit" className={sekolah ? "inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-indigo-800 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-900/20 transition hover:brightness-110" : `${buttonClass} w-full py-3`}>
          Masuk
        </button>
      </form>
    </AuthShell>
  );
}
