import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { formatTanggal, parseTanggal, tanggalHariIni } from "@/lib/kegiatan";
import { ROLE_LIHAT_FASILITAS, ROLE_TULIS_PERPUSTAKAAN } from "@/lib/fasilitas";
import { hapusBuku, tambahBuku, ubahBuku } from "@/app/actions/fasilitas";
import {
  buttonClass, Card, EditHapus, EmptyRow, ErrorBanner, Field, inputClass,
  PageTitle, SuccessBanner, tableClass, tdClass, thClass,
} from "@/components/ui";

export default async function PerpustakaanPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; error?: string; sukses?: string }>;
}) {
  const session = await requireRole(ROLE_LIHAT_FASILITAS);
  await requireFitur(session.madrasahId, "PERPUSTAKAAN");
  const madrasahId = session.madrasahId;
  const { q, error, sukses } = await searchParams;
  const bolehTulis = ROLE_TULIS_PERPUSTAKAAN.includes(session.role);
  const hariIni = parseTanggal(tanggalHariIni()) as Date;

  const [bukuList, aktif, terlambat] = await Promise.all([
    prisma.buku.findMany({
      where: {
        madrasahId, deletedAt: null,
        ...(q ? { OR: [
          { judul: { contains: q, mode: "insensitive" } },
          { penulis: { contains: q, mode: "insensitive" } },
        ] } : {}),
      },
      include: { _count: { select: { peminjamanBuku: { where: { tanggalKembali: null } } } } },
      orderBy: { judul: "asc" },
    }),
    prisma.peminjamanBuku.count({ where: { madrasahId, tanggalKembali: null } }),
    prisma.peminjamanBuku.count({
      where: { madrasahId, tanggalKembali: null, tanggalJatuhTempo: { lt: hariIni } },
    }),
  ]);
  const totalEksemplar = bukuList.reduce((t, b) => t + b.jumlahEksemplar, 0);
  const ringkasan = [
    { label: "Total Judul", nilai: bukuList.length },
    { label: "Total Eksemplar", nilai: totalEksemplar },
    { label: "Sedang Dipinjam", nilai: aktif },
    { label: "Terlambat", nilai: terlambat },
  ];

  return (
    <div>
      <PageTitle title="Perpustakaan" description="Katalog buku dan sirkulasi peminjaman." />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <div className="mb-4 flex gap-2 text-sm">
        <span className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white">Katalog</span>
        <Link href="/perpustakaan/peminjaman" className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50">Peminjaman</Link>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {ringkasan.map((r) => (
          <Card key={r.label}>
            <p className="text-sm text-slate-500">{r.label}</p>
            <p className="mt-1 text-2xl font-bold text-emerald-950 tabular-nums">{r.nilai}</p>
          </Card>
        ))}
      </div>
      <Card>
        <form method="get" className="mb-4 flex gap-2">
          <input name="q" defaultValue={q ?? ""} placeholder="Cari judul atau penulis..." className={inputClass} />
          <button type="submit" className={buttonClass}>Cari</button>
        </form>
        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
            <thead><tr>
              <th className={thClass}>Judul</th><th className={thClass}>Penulis</th>
              <th className={thClass}>Kategori</th><th className={thClass}>Rak</th>
              <th className={thClass}>Eksemplar</th><th className={thClass}>Dipinjam</th>
              <th className={thClass}>Tersedia</th>
              {bolehTulis ? <th className={thClass}>Aksi</th> : null}
            </tr></thead>
            <tbody>
              {bukuList.length === 0 ? (
                <EmptyRow colSpan={bolehTulis ? 8 : 7} text="Belum ada buku di katalog." />
              ) : bukuList.map((b) => (
                <tr key={b.id}>
                  <td className={tdClass}>
                    <span className="font-medium">{b.judul}</span>
                    {b.isbn ? <span className="block text-xs text-slate-500">ISBN {b.isbn}</span> : null}
                    {b.penerbit || b.tahunTerbit ? (
                      <span className="block text-xs text-slate-500">{[b.penerbit, b.tahunTerbit].filter(Boolean).join(", ")}</span>
                    ) : null}
                  </td>
                  <td className={tdClass}>{b.penulis ?? "-"}</td>
                  <td className={tdClass}>{b.kategori ?? "-"}</td>
                  <td className={tdClass}>{b.lokasiRak ?? "-"}</td>
                  <td className={tdClass}>{b.jumlahEksemplar}</td>
                  <td className={tdClass}>{b._count.peminjamanBuku}</td>
                  <td className={tdClass}>{b.jumlahEksemplar - b._count.peminjamanBuku}</td>
                  {bolehTulis ? (
                    <td className={tdClass}>
                      <EditHapus jenis="Buku" nama={b.judul} idValue={b.id} editAction={ubahBuku} hapusAction={hapusBuku}>
                        <Field label="Judul"><input name="judul" required defaultValue={b.judul} className={inputClass} /></Field>
                        <Field label="Penulis"><input name="penulis" defaultValue={b.penulis ?? ""} className={inputClass} /></Field>
                        <Field label="Penerbit"><input name="penerbit" defaultValue={b.penerbit ?? ""} className={inputClass} /></Field>
                        <Field label="Tahun Terbit"><input name="tahunTerbit" type="number" defaultValue={b.tahunTerbit ?? ""} className={inputClass} /></Field>
                        <Field label="ISBN"><input name="isbn" defaultValue={b.isbn ?? ""} className={inputClass} /></Field>
                        <Field label="Kategori"><input name="kategori" defaultValue={b.kategori ?? ""} className={inputClass} /></Field>
                        <Field label="Jumlah Eksemplar"><input name="jumlahEksemplar" type="number" min={1} required defaultValue={b.jumlahEksemplar} className={inputClass} /></Field>
                        <Field label="Lokasi Rak"><input name="lokasiRak" defaultValue={b.lokasiRak ?? ""} className={inputClass} /></Field>
                      </EditHapus>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">Per {formatTanggal(hariIni)}.</p>
      </Card>
      {bolehTulis ? (
        <div className="mt-6">
          <Card>
            <h2 className="mb-4 font-semibold text-emerald-950">Tambah Buku</h2>
            <form action={tambahBuku} className="grid gap-4 md:grid-cols-3">
              <Field label="Judul"><input name="judul" required className={inputClass} /></Field>
              <Field label="Penulis"><input name="penulis" className={inputClass} /></Field>
              <Field label="Penerbit"><input name="penerbit" className={inputClass} /></Field>
              <Field label="Tahun Terbit"><input name="tahunTerbit" type="number" className={inputClass} /></Field>
              <Field label="ISBN"><input name="isbn" className={inputClass} /></Field>
              <Field label="Kategori"><input name="kategori" className={inputClass} /></Field>
              <Field label="Jumlah Eksemplar"><input name="jumlahEksemplar" type="number" min={1} defaultValue={1} className={inputClass} /></Field>
              <Field label="Lokasi Rak"><input name="lokasiRak" className={inputClass} /></Field>
              <div className="flex items-end"><button type="submit" className={buttonClass}>Tambah Buku</button></div>
            </form>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
