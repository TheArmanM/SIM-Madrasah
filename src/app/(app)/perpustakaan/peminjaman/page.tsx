import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { formatTanggal, parseTanggal, tanggalHariIni, tanggalKeInput } from "@/lib/kegiatan";
import { formatRupiah } from "@/lib/keuangan";
import {
  hariTerlambat, ROLE_LIHAT_FASILITAS, ROLE_TULIS_PERPUSTAKAAN,
  STATUS_PINJAM_BUKU_LABEL, statusPinjamBukuTampil,
} from "@/lib/fasilitas";
import { kembalikanBuku, pinjamBuku } from "@/app/actions/fasilitas";
import {
  buttonClass, Card, EmptyRow, ErrorBanner, Field, inputClass,
  PageTitle, SuccessBanner, tableClass, tdClass, thClass,
} from "@/components/ui";

export default async function PeminjamanBukuPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole(ROLE_LIHAT_FASILITAS);
  await requireFitur(session.madrasahId, "PERPUSTAKAAN");
  const madrasahId = session.madrasahId;
  const { error, sukses } = await searchParams;
  const bolehTulis = ROLE_TULIS_PERPUSTAKAAN.includes(session.role);
  const hariIniStr = tanggalHariIni();
  const hariIni = parseTanggal(hariIniStr) as Date;
  const jatuhTempoDefault = new Date(hariIni);
  jatuhTempoDefault.setUTCDate(jatuhTempoDefault.getUTCDate() + 7);

  const [bukuList, siswaList, guruList, pinjamList] = await Promise.all([
    prisma.buku.findMany({
      where: { madrasahId, deletedAt: null },
      include: { _count: { select: { peminjamanBuku: { where: { tanggalKembali: null } } } } },
      orderBy: { judul: "asc" },
    }),
    prisma.siswa.findMany({
      where: { madrasahId, deletedAt: null, status: "AKTIF" },
      select: { id: true, nama: true }, orderBy: { nama: "asc" },
    }),
    prisma.guru.findMany({
      where: { madrasahId, deletedAt: null, isAktif: true },
      select: { id: true, nama: true }, orderBy: { nama: "asc" },
    }),
    prisma.peminjamanBuku.findMany({
      where: { madrasahId },
      include: {
        buku: { select: { judul: true } },
        siswa: { select: { nama: true } },
        guru: { select: { nama: true } },
      },
      orderBy: [{ tanggalKembali: "asc" }, { tanggalJatuhTempo: "asc" }],
      take: 100,
    }),
  ]);
  const aktif = pinjamList.filter((p) => !p.tanggalKembali);
  const riwayat = pinjamList.filter((p) => p.tanggalKembali);

  const baris = (p: (typeof pinjamList)[number], denganTombol: boolean) => {
    const status = statusPinjamBukuTampil(p, hariIni);
    const telat = hariTerlambat(p.tanggalJatuhTempo, p.tanggalKembali ?? hariIni);
    return (
      <tr key={p.id}>
        <td className={tdClass}>{p.buku.judul}</td>
        <td className={tdClass}>{p.siswa?.nama ?? p.guru?.nama ?? "-"}</td>
        <td className={tdClass}>{formatTanggal(p.tanggalPinjam)}</td>
        <td className={tdClass}>{formatTanggal(p.tanggalJatuhTempo)}</td>
        <td className={tdClass}>
          {STATUS_PINJAM_BUKU_LABEL[status]}
          {telat > 0 ? <span className="block text-xs text-red-700">{telat} hari terlambat</span> : null}
        </td>
        <td className={tdClass}>{p.denda > 0 ? formatRupiah(p.denda) : "-"}</td>
        <td className={tdClass}>
          {denganTombol && bolehTulis ? (
            <form action={kembalikanBuku}>
              <input type="hidden" name="id" value={p.id} />
              <button type="submit" className="rounded-lg border border-emerald-700 px-3 py-1 text-sm font-medium text-emerald-800 hover:bg-emerald-50">
                Kembalikan
              </button>
            </form>
          ) : p.tanggalKembali ? formatTanggal(p.tanggalKembali) : "-"}
        </td>
      </tr>
    );
  };

  const tabel = (judul: string, data: typeof pinjamList, tombol: boolean) => (
    <div className="mt-6">
      <Card>
        <h2 className="mb-4 font-semibold text-emerald-950">{judul}</h2>
        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
            <thead><tr>
              <th className={thClass}>Buku</th><th className={thClass}>Peminjam</th>
              <th className={thClass}>Pinjam</th><th className={thClass}>Jatuh Tempo</th>
              <th className={thClass}>Status</th><th className={thClass}>Denda</th>
              <th className={thClass}>{tombol ? "Aksi" : "Kembali"}</th>
            </tr></thead>
            <tbody>
              {data.length === 0
                ? <EmptyRow colSpan={7} text="Belum ada data peminjaman." />
                : data.map((p) => baris(p, tombol))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );

  return (
    <div>
      <PageTitle title="Peminjaman Buku" description="Pinjam dan kembalikan buku perpustakaan. Denda keterlambatan Rp1.000 per hari." />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <div className="mb-4 flex gap-2 text-sm">
        <Link href="/perpustakaan" className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50">Katalog</Link>
        <span className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white">Peminjaman</span>
      </div>
      {bolehTulis ? (
        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">Pinjam Buku</h2>
          <form action={pinjamBuku} className="grid gap-4 md:grid-cols-3">
            <Field label="Buku">
              <select name="bukuId" required className={inputClass} defaultValue="">
                <option value="">— Pilih buku —</option>
                {bukuList.map((b) => {
                  const tersedia = b.jumlahEksemplar - b._count.peminjamanBuku;
                  return (
                    <option key={b.id} value={b.id} disabled={tersedia <= 0}>
                      {b.judul} (tersedia {tersedia})
                    </option>
                  );
                })}
              </select>
            </Field>
            <Field label="Siswa (pilih salah satu)">
              <select name="siswaId" className={inputClass} defaultValue="">
                <option value="">— Bukan siswa —</option>
                {siswaList.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
              </select>
            </Field>
            <Field label="Guru (pilih salah satu)">
              <select name="guruId" className={inputClass} defaultValue="">
                <option value="">— Bukan guru —</option>
                {guruList.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
              </select>
            </Field>
            <Field label="Tanggal Pinjam">
              <input name="tanggalPinjam" type="date" required defaultValue={hariIniStr} className={inputClass} />
            </Field>
            <Field label="Jatuh Tempo">
              <input name="tanggalJatuhTempo" type="date" required defaultValue={tanggalKeInput(jatuhTempoDefault)} className={inputClass} />
            </Field>
            <Field label="Catatan"><input name="catatan" className={inputClass} /></Field>
            <div className="flex items-end"><button type="submit" className={buttonClass}>Catat Peminjaman</button></div>
          </form>
        </Card>
      ) : null}
      {tabel("Sedang Dipinjam", aktif, true)}
      {tabel("Riwayat Pengembalian", riwayat, false)}
    </div>
  );
}
