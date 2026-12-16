import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { terimaUndanganAdmin } from "@/app/actions/undangan";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
} from "@/components/ui";

export default async function UndanganAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const { error } = await searchParams;
  const undangan = await prisma.undanganAdmin.findUnique({
    where: {
      tokenHash: createHash("sha256").update(token).digest("hex"),
    },
    include: {
      user: { select: { nama: true, email: true } },
      madrasah: { select: { nama: true } },
    },
  });
  const berlaku =
    undangan && !undangan.dipakaiAt && undangan.berakhirAt > new Date();

  return (
    <main className="mx-auto min-h-screen w-full max-w-xl px-4 py-10 sm:px-6">
      <PageTitle
        title="Undangan Admin Madrasah"
        description={
          berlaku
            ? `${undangan.user.nama} (${undangan.user.email}) diundang menjadi Admin Madrasah untuk ${undangan.madrasah.nama}. Atur kata sandi Anda sendiri untuk mulai.`
            : "Tautan undangan tidak berlaku atau sudah kedaluwarsa. Minta tautan baru ke operator platform."
        }
      />
      <ErrorBanner message={error} />
      {berlaku ? (
        <Card>
          <form
            action={terimaUndanganAdmin.bind(null, token)}
            className="space-y-4"
          >
            <Field label="Kata Sandi Baru (min. 8 karakter)">
              <input
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className={inputClass}
              />
            </Field>
            <Field label="Konfirmasi Kata Sandi">
              <input
                name="konfirmasi"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className={inputClass}
              />
            </Field>
            <button type="submit" className={`${buttonClass} w-full`}>
              Atur Kata Sandi &amp; Masuk
            </button>
            <p className="text-xs text-slate-500">
              Tautan ini sekali pakai dan berakhir{" "}
              {undangan.berakhirAt.toLocaleString("id-ID", {
                timeZone: "Asia/Jakarta",
              })}{" "}
              WIB. Operator platform tidak mengetahui kata sandi Anda.
            </p>
          </form>
        </Card>
      ) : null}
    </main>
  );
}
