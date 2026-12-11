import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { formatTanggal } from "@/lib/kegiatan";
import {
  tandaiNotifikasiDibaca,
  tandaiSemuaNotifikasiDibaca,
} from "@/app/actions/komunikasi";
import {
  buttonClass,
  Card,
  ErrorBanner,
  PageTitle,
  SuccessBanner,
} from "@/components/ui";

export default async function NotifikasiPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireTenant();
  const { error, sukses } = await searchParams;

  const [daftar, belumDibaca] = await Promise.all([
    prisma.notifikasi.findMany({
      where: { madrasahId: session.madrasahId, userId: session.userId },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.notifikasi.count({
      where: {
        madrasahId: session.madrasahId,
        userId: session.userId,
        dibacaAt: null,
      },
    }),
  ]);

  return (
    <>
      <PageTitle
        title="Notifikasi"
        description={
          belumDibaca > 0
            ? `${belumDibaca} notifikasi belum dibaca.`
            : "Semua notifikasi sudah dibaca."
        }
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-emerald-950">
            Daftar Notifikasi ({daftar.length})
          </h2>
          {belumDibaca > 0 ? (
            <form action={tandaiSemuaNotifikasiDibaca}>
              <button type="submit" className={buttonClass}>
                Tandai Semua Dibaca
              </button>
            </form>
          ) : null}
        </div>
        {daftar.length === 0 ? (
          <p className="text-sm text-slate-500">
            Belum ada notifikasi. Pengumuman baru, pembayaran tercatat, dan
            pendaftar PPDB yang diterima akan muncul di sini.
          </p>
        ) : (
          <ul className="space-y-4">
            {daftar.map((n) => (
              <li
                key={n.id}
                className={`rounded-lg border px-4 py-3 ${
                  n.dibacaAt
                    ? "border-slate-100"
                    : "border-amber-200 bg-amber-50"
                }`}
              >
                <p className="font-semibold text-slate-900">
                  {n.judul}
                  {!n.dibacaAt ? (
                    <span className="ml-2 rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-900">
                      Baru
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatTanggal(n.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                  {n.isi}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {n.tautan ? (
                    <Link
                      href={n.tautan}
                      className="text-sm font-semibold text-emerald-700 underline"
                    >
                      Buka
                    </Link>
                  ) : null}
                  {!n.dibacaAt ? (
                    <form action={tandaiNotifikasiDibaca}>
                      <input type="hidden" name="notifikasiId" value={n.id} />
                      <button
                        type="submit"
                        className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 sm:min-h-0 sm:px-2 sm:py-1"
                      >
                        Tandai Dibaca
                      </button>
                    </form>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
