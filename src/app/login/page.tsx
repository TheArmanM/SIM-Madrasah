import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { buttonClass, Card, ErrorBanner, Field, inputClass } from "@/components/ui";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <h1 className="mb-1 text-center text-3xl font-bold text-emerald-950">
        SIM Madrasah
      </h1>
      <p className="mb-6 text-center text-sm text-slate-600">
        Masuk ke akun madrasah Anda
      </p>
      <Card>
        <ErrorBanner message={error} />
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
            />
          </Field>
          <button type="submit" className={`${buttonClass} w-full`}>
            Masuk
          </button>
        </form>
      </Card>
      <p className="mt-4 text-center text-sm text-slate-600">
        Madrasah Anda belum terdaftar?{" "}
        <Link href="/daftar" className="font-semibold text-emerald-800 underline">
          Daftar di sini
        </Link>
      </p>
    </main>
  );
}
