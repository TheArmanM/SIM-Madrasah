import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { simpanNilaiSiswa } from "@/app/actions/nilai";
import { formatNilai, JENIS_KOMPONEN_LABEL } from "@/lib/nilai";
import { ambilGuruScope, scopeBolehPasangan } from "@/lib/guru-scope";
import { GuruScopeNotice } from "@/components/guru-scope-notice";
import {
  buttonClass,
  Card,
  EmptyRow,
  ErrorBanner,
  inputClass,
  PageTitle,
  SuccessBanner,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

export default async function InputNilaiPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string; komponenId?: string }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "TATA_USAHA",
    "GURU",
  ]);
  const params = await searchParams;
  const bisaTulis = session.role !== "KEPALA_MADRASAH";
  const madrasahId = session.madrasahId;

  const scope = await ambilGuruScope(session);
  const komponenMentah = params.komponenId
    ? await prisma.komponenNilai.findFirst({
        where: { id: params.komponenId, madrasahId },
        include: { rombel: true, mataPelajaran: true, guru: true, semester: true },
      })
    : null;
  // Guru hanya komponen kelas/mapel ampuan; di luar itu dianggap tidak ditemukan.
  const komponen =
    komponenMentah &&
    scopeBolehPasangan(scope, komponenMentah.rombelId, komponenMentah.mataPelajaranId)
      ? komponenMentah
      : null;

  if (!komponen) {
    return (
      <>
        <PageTitle title="Input Nilai" />
        <ErrorBanner message={params.error ?? "Komponen nilai tidak ditemukan."} />
        <GuruScopeNotice scope={scope} />
        <Card>
          <p className="py-6 text-center text-sm text-slate-500">
            Pilih komponen dari menu{" "}
            <Link href="/nilai" className="font-semibold text-emerald-800 underline">
              Penilaian
            </Link>
            .
          </p>
        </Card>
      </>
    );
  }

  const penempatan = await prisma.penempatanSiswa.findMany({
    where: {
      madrasahId,
      rombelId: komponen.rombelId,
      tahunAjaranId: komponen.rombel.tahunAjaranId,
      siswa: { deletedAt: null, status: "AKTIF" },
    },
    orderBy: { siswa: { nama: "asc" } },
    include: { siswa: true },
  });
  const tersimpan = await prisma.nilaiSiswa.findMany({
    where: { madrasahId, komponenNilaiId: komponen.id },
  });
  const petaNilai = new Map(tersimpan.map((n) => [n.siswaId, n]));
  const rataKelas =
    tersimpan.length === 0
      ? null
      : tersimpan.reduce((s, n) => s + n.nilai, 0) / tersimpan.length;

  return (
    <>
      <PageTitle
        title={`Input Nilai: ${komponen.nama}`}
        description={`${JENIS_KOMPONEN_LABEL[komponen.jenis]} · ${komponen.mataPelajaran.nama} · Rombel ${komponen.rombel.nama} · Bobot ${komponen.bobot}%${komponen.guru ? ` · ${komponen.guru.nama}` : ""}. Kosongkan bila siswa belum dinilai.`}
      />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />

      <div className="mb-6 flex flex-wrap gap-3 text-sm text-slate-700">
        <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
          Terisi: <strong>{tersimpan.length}</strong> dari {penempatan.length} siswa
        </span>
        <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
          Rata-rata kelas: <strong>{formatNilai(rataKelas)}</strong>
        </span>
        <Link href="/nilai" className="px-1 py-1 font-semibold text-emerald-800 underline">
          Kembali ke daftar komponen
        </Link>
      </div>

      <Card>
        <form action={simpanNilaiSiswa}>
          <input type="hidden" name="komponenId" value={komponen.id} />
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Nama Siswa</th>
                <th className={thClass}>NIS</th>
                <th className={thClass}>Nilai (0–100)</th>
                <th className={thClass}>Catatan</th>
              </tr>
            </thead>
            <tbody>
              {penempatan.length === 0 ? (
                <EmptyRow colSpan={4} text="Belum ada siswa aktif di rombel ini." />
              ) : (
                penempatan.map((p) => {
                  const nilai = petaNilai.get(p.siswaId);
                  return (
                    <tr key={p.id}>
                      <td className={tdClass}>{p.siswa.nama}</td>
                      <td className={tdClass}>{p.siswa.nis ?? "—"}</td>
                      <td className={tdClass}>
                        <input
                          name={`nilai_${p.siswaId}`}
                          type="number"
                          min={0}
                          max={100}
                          step="0.1"
                          defaultValue={nilai?.nilai ?? ""}
                          disabled={!bisaTulis}
                          className={`${inputClass} w-28`}
                          placeholder="—"
                        />
                      </td>
                      <td className={tdClass}>
                        <input
                          name={`catatan_${p.siswaId}`}
                          defaultValue={nilai?.catatan ?? ""}
                          disabled={!bisaTulis}
                          className={inputClass}
                          placeholder="Opsional"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>
          {bisaTulis && penempatan.length > 0 ? (
            <button type="submit" className={`${buttonClass} mt-4`}>
              Simpan Nilai
            </button>
          ) : null}
        </form>
      </Card>
    </>
  );
}
