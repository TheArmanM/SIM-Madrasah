import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { prosesKenaikanKelas } from "@/app/actions/nilai";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  SuccessBanner,
} from "@/components/ui";

export default async function KenaikanKelasPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole(["ADMIN_MADRASAH", "TATA_USAHA"]);
  const params = await searchParams;
  const madrasahId = session.madrasahId;

  const rombelList = await prisma.rombel.findMany({
    where: { madrasahId, deletedAt: null, tingkat: { jenjang: { isAktif: true, deletedAt: null } } },
    orderBy: [{ tahunAjaran: { nama: "desc" } }, { nama: "asc" }],
    include: {
      tingkat: { include: { jenjang: true } },
      tahunAjaran: true,
      _count: { select: { penempatanSiswa: true } },
    },
  });

  const label = (r: (typeof rombelList)[number]) =>
    `${r.tingkat.jenjang.kode} · ${r.tingkat.nama} · ${r.nama} (${r.tahunAjaran.nama}, ${r._count.penempatanSiswa} penempatan)`;

  return (
    <>
      <PageTitle
        title="Kenaikan Kelas & Kelulusan"
        description="Pindahkan semua siswa aktif satu rombel ke rombel tujuan (penempatan baru mengikuti tahun ajaran rombel tujuan), atau tandai mereka lulus. Siswa yang sudah punya penempatan di tahun ajaran tujuan akan dilewati."
      />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />

      <Card>
        {rombelList.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Belum ada rombel. Buat rombel dulu di menu Kelas &amp; Rombel.
          </p>
        ) : (
          <form action={prosesKenaikanKelas} className="max-w-xl space-y-4">
            <Field label="Rombel Asal">
              <select name="rombelAsalId" required className={inputClass}>
                <option value="">— Pilih rombel asal —</option>
                {rombelList.map((r) => (
                  <option key={r.id} value={r.id}>
                    {label(r)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Rombel Tujuan (kosongkan bila menandai lulus)">
              <select name="rombelTujuanId" defaultValue="" className={inputClass}>
                <option value="">— Pilih rombel tujuan —</option>
                {rombelList.map((r) => (
                  <option key={r.id} value={r.id}>
                    {label(r)}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input name="tandaiLulus" type="checkbox" />
              Tandai siswa rombel asal sebagai <strong>lulus</strong> (abaikan rombel
              tujuan)
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <input name="konfirmasi" type="checkbox" required />
              Saya yakin memproses kenaikan kelas/kelulusan ini.
            </label>
            <button type="submit" className={buttonClass}>
              Proses
            </button>
          </form>
        )}
      </Card>

      <p className="mt-4 text-sm">
        <Link href="/rapor" className="font-semibold text-emerald-800 underline">
          ← Kembali ke rapor
        </Link>
      </p>
    </>
  );
}
