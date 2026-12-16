import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { formatTanggal, tanggalHariIni } from "@/lib/kegiatan";
import {
  KONDISI_LABEL, KONDISI_LIST, ROLE_LIHAT_FASILITAS,
  ROLE_TULIS_INVENTARIS_SURAT,
} from "@/lib/fasilitas";
import { kembalikanAset, pinjamAset } from "@/app/actions/fasilitas";
import {
  buttonClass, Card, EmptyRow, ErrorBanner, Field, inputClass,
  PageTitle, SuccessBanner, tableClass, tdClass, thClass,
} from "@/components/ui";

export default async function PeminjamanAsetPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole(ROLE_LIHAT_FASILITAS);
  await requireFitur(session.madrasahId, "INVENTARIS");
  const madrasahId = session.madrasahId;
  const { error, sukses } = await searchParams;
  const bolehTulis = ROLE_TULIS_INVENTARIS_SURAT.includes(session.role);

  const [asetList, guruList, pinjamList, pinjamAktif] = await Promise.all([
    prisma.aset.findMany({
      where: { madrasahId, deletedAt: null },
      select: { id: true, kode: true, nama: true, jumlah: true },
      orderBy: { kode: "asc" },
    }),
    prisma.guru.findMany({
      where: { madrasahId, deletedAt: null, isAktif: true },
      select: { id: true, nama: true }, orderBy: { nama: "asc" },
    }),
    prisma.peminjamanAset.findMany({
      where: { madrasahId },
      include: { aset: { select: { kode: true, nama: true } } },
      orderBy: [{ tanggalKembali: "asc" }, { tanggalPinjam: "desc" }],
      take: 100,
    }),
    prisma.peminjamanAset.groupBy({
      by: ["asetId"],
      where: { madrasahId, tanggalKembali: null },
      _sum: { jumlah: true },
    }),
  ]);
  const dipinjamMap = new Map(pinjamAktif.map((p) => [p.asetId, p._sum.jumlah ?? 0]));
  const aktif = pinjamList.filter((p) => !p.tanggalKembali);
  const riwayat = pinjamList.filter((p) => p.tanggalKembali);

  const tabel = (judul: string, data: typeof pinjamList, tombol: boolean) => (
    <div className="mt-6">
      <Card>
        <h2 className="mb-4 font-semibold text-emerald-950">{judul}</h2>
        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
            <thead><tr>
              <th className={thClass}>Aset</th><th className={thClass}>Peminjam</th>
              <th className={thClass}>Jumlah</th><th className={thClass}>Pinjam</th>
              <th className={thClass}>Rencana Kembali</th><th className={thClass}>Keperluan</th>
              <th className={thClass}>{tombol ? "Aksi" : "Kembali"}</th>
            </tr></thead>
            <tbody>
              {data.length === 0 ? (
                <EmptyRow colSpan={7} text="Belum ada data peminjaman aset." />
              ) : data.map((p) => (
                <tr key={p.id}>
                  <td className={tdClass}>{p.aset.kode} - {p.aset.nama}</td>
                  <td className={tdClass}>{p.peminjamNama}</td>
                  <td className={tdClass}>{p.jumlah}</td>
                  <td className={tdClass}>{formatTanggal(p.tanggalPinjam)}</td>
                  <td className={tdClass}>{p.tanggalRencanaKembali ? formatTanggal(p.tanggalRencanaKembali) : "-"}</td>
                  <td className={tdClass}>{p.keperluan ?? "-"}</td>
                  <td className={tdClass}>
                    {tombol && bolehTulis ? (
                      <form action={kembalikanAset} className="flex items-center gap-2">
                        <input type="hidden" name="id" value={p.id} />
                        <select name="kondisiKembali" className={inputClass} defaultValue="BAIK" aria-label="Kondisi saat kembali">
                          {KONDISI_LIST.map((k) => <option key={k} value={k}>{KONDISI_LABEL[k]}</option>)}
                        </select>
                        <button type="submit" className="shrink-0 rounded-lg border border-emerald-700 px-3 py-1 text-sm font-medium text-emerald-800 hover:bg-emerald-50">
                          Kembalikan
                        </button>
                      </form>
                    ) : p.tanggalKembali ? (
                      <>
                        {formatTanggal(p.tanggalKembali)}
                        {p.kondisiKembali ? (
                          <span className="block text-xs text-slate-500">{KONDISI_LABEL[p.kondisiKembali]}</span>
                        ) : null}
                      </>
                    ) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );

  return (
    <div>
      <PageTitle title="Peminjaman Aset" description="Pinjam dan kembalikan aset inventaris madrasah." />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <div className="mb-4 flex gap-2 text-sm">
        <Link href="/inventaris" className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50">Daftar Aset</Link>
        <span className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white">Peminjaman</span>
      </div>
      {bolehTulis ? (
        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">Pinjam Aset</h2>
          <form action={pinjamAset} className="grid gap-4 md:grid-cols-3">
            <Field label="Aset">
              <select name="asetId" required className={inputClass} defaultValue="">
                <option value="">— Pilih aset —</option>
                {asetList.map((a) => {
                  const tersedia = a.jumlah - (dipinjamMap.get(a.id) ?? 0);
                  return (
                    <option key={a.id} value={a.id} disabled={tersedia <= 0}>
                      {a.kode} - {a.nama} (tersedia {tersedia})
                    </option>
                  );
                })}
              </select>
            </Field>
            <Field label="Nama Peminjam"><input name="peminjamNama" required className={inputClass} /></Field>
            <Field label="Guru (opsional)">
              <select name="guruId" className={inputClass} defaultValue="">
                <option value="">— Bukan guru —</option>
                {guruList.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
              </select>
            </Field>
            <Field label="Jumlah"><input name="jumlah" type="number" min={1} defaultValue={1} className={inputClass} /></Field>
            <Field label="Tanggal Pinjam">
              <input name="tanggalPinjam" type="date" required defaultValue={tanggalHariIni()} className={inputClass} />
            </Field>
            <Field label="Rencana Kembali">
              <input name="tanggalRencanaKembali" type="date" className={inputClass} />
            </Field>
            <Field label="Keperluan"><input name="keperluan" className={inputClass} /></Field>
            <div className="flex items-end"><button type="submit" className={buttonClass}>Catat Peminjaman</button></div>
          </form>
        </Card>
      ) : null}
      {tabel("Sedang Dipinjam", aktif, true)}
      {tabel("Riwayat Pengembalian", riwayat, false)}
    </div>
  );
}
