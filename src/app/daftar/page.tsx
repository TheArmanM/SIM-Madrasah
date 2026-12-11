import Link from "next/link";
import { daftarAction } from "@/app/actions/auth";
import { AuthShell } from "@/components/auth-shell";
import { buttonClass, ErrorBanner, Field, inputClass } from "@/components/ui";

export default async function DaftarPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <AuthShell
      judul="Daftarkan Madrasah"
      deskripsi="Buat akun madrasah baru beserta akun adminnya. Jenjang RA–MAK langsung disiapkan dan siap dipakai."
      foto="https://images.pexels.com/photos/17502790/pexels-photo-17502790.jpeg?auto=compress&cs=tinysrgb&w=1200"
      fotoAlt="Foto ilustrasi siswa Indonesia berpeci membaca Al-Qur'an"
      tagline="Mulai dalam hitungan menit: PPDB online, jadwal, absensi, nilai, rapor, dan SPP dalam satu platform untuk semua jenjang madrasah."
      bawah={
        <>
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-emerald-800 underline decoration-amber-400 decoration-2 underline-offset-4 transition hover:text-emerald-950"
          >
            Masuk
          </Link>
        </>
      }
    >
      <ErrorBanner message={error} />
      <form action={daftarAction} className="space-y-4">
        <Field label="Nama Madrasah">
          <input
            name="namaMadrasah"
            required
            className={inputClass}
            placeholder="Contoh: MTs Al-Hikmah"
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
            placeholder="admin@madrasah.sch.id"
          />
        </Field>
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
        <button type="submit" className={`${buttonClass} w-full py-3`}>
          Daftar
        </button>
      </form>
    </AuthShell>
  );
}
