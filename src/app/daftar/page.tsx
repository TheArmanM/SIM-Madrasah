import Link from "next/link";
import { daftarAction } from "@/app/actions/auth";
import { buttonClass, Card, ErrorBanner, Field, inputClass } from "@/components/ui";

export default async function DaftarPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <h1 className="mb-1 text-center text-3xl font-bold text-emerald-950">
        Daftarkan Madrasah
      </h1>
      <p className="mb-6 text-center text-sm text-slate-600">
        Buat akun madrasah baru beserta akun adminnya. Jenjang RA–MAK langsung
        disiapkan.
      </p>
      <Card>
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
            />
          </Field>
          <button type="submit" className={`${buttonClass} w-full`}>
            Daftar
          </button>
        </form>
      </Card>
      <p className="mt-4 text-center text-sm text-slate-600">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-semibold text-emerald-800 underline">
          Masuk
        </Link>
      </p>
    </main>
  );
}
