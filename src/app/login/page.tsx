import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { buttonClass, ErrorBanner, Field, SuccessBanner, inputClass } from "@/components/ui";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const { error, sukses } = await searchParams;
  return (
    <AuthShell
      judul="Selamat Datang Kembali"
      deskripsi="Masuk ke akun madrasah Anda untuk melanjutkan pengelolaan akademik, keuangan, dan layanan madrasah."
      foto="https://images.pexels.com/photos/35865722/pexels-photo-35865722.jpeg?auto=compress&cs=tinysrgb&w=1200"
      fotoAlt="Foto ilustrasi siswi Indonesia berseragam dan berhijab belajar di kelas"
      tagline="Satu platform untuk PPDB, akademik, keuangan, perpustakaan, hingga portal wali murid — data setiap madrasah terpisah dan aman."
      bawah={
        <>
          Madrasah Anda belum terdaftar?{" "}
          <Link
            href="/daftar"
            className="font-semibold text-emerald-800 underline decoration-amber-400 decoration-2 underline-offset-4 transition hover:text-emerald-950"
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
            placeholder="admin@madrasah.sch.id"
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
        <button type="submit" className={`${buttonClass} w-full py-3`}>
          Masuk
        </button>
      </form>
    </AuthShell>
  );
}
