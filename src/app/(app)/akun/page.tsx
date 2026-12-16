import { prisma } from "@/lib/prisma";
import { requireSession, ROLE_LABEL } from "@/lib/auth";
import { gantiKataSandi } from "@/app/actions/akun";
import {
  buttonClass, Card, ErrorBanner, Field, inputClass, PageTitle, SuccessBanner,
} from "@/components/ui";

export default async function AkunPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireSession();
  const { error, sukses } = await searchParams;
  const memberships = await prisma.membership.findMany({
    where: { userId: session.userId, isAktif: true },
    include: { madrasah: { select: { nama: true } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <>
      <PageTitle title="Akun Saya" description="Profil dan keamanan akun Anda." />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">Profil</h2>
          <dl className="space-y-2 text-sm">
            <div><dt className="text-slate-500">Nama</dt><dd className="font-medium">{session.nama}</dd></div>
            <div><dt className="text-slate-500">Email</dt><dd className="font-medium">{session.email}</dd></div>
            <div>
              <dt className="text-slate-500">Madrasah &amp; Peran Aktif</dt>
              <dd className="font-medium">
                {session.madrasahNama && session.role
                  ? `${session.madrasahNama} — ${session.aksesBantuanId ? "Operator Platform (izin bantuan sementara)" : ROLE_LABEL[session.role]}`
                  : session.isOperator ? "Operator Platform" : "—"}
              </dd>
            </div>
            {memberships.length > 1 ? (
              <div>
                <dt className="text-slate-500">Semua Keanggotaan</dt>
                <dd className="font-medium">
                  {memberships.map((m) => `${m.madrasah.nama} (${ROLE_LABEL[m.role]})`).join("; ")}
                </dd>
                <p className="mt-1 text-xs text-slate-500">
                  Gunakan pemilih madrasah di sidebar untuk berpindah konteks.
                </p>
              </div>
            ) : null}
          </dl>
        </Card>
        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">Ganti Kata Sandi</h2>
          <form action={gantiKataSandi} className="space-y-4">
            <Field label="Kata Sandi Lama">
              <input name="kataSandiLama" type="password" required autoComplete="current-password" className={inputClass} />
            </Field>
            <Field label="Kata Sandi Baru (min. 8 karakter)">
              <input name="kataSandiBaru" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
            </Field>
            <Field label="Konfirmasi Kata Sandi Baru">
              <input name="konfirmasi" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
            </Field>
            <button type="submit" className={buttonClass}>Ganti Kata Sandi</button>
          </form>
        </Card>
      </div>
    </>
  );
}
