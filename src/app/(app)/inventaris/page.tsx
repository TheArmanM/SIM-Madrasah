import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import {
  KONDISI_LABEL, KONDISI_LIST, ROLE_LIHAT_FASILITAS,
  ROLE_TULIS_INVENTARIS_SURAT,
} from "@/lib/fasilitas";
import { hapusAset, tambahAset, ubahAset } from "@/app/actions/fasilitas";
import {
  buttonClass, Card, EditHapus, EmptyRow, ErrorBanner, Field, inputClass,
  PageTitle, SuccessBanner, tableClass, tdClass, thClass,
} from "@/components/ui";

export default async function InventarisPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; error?: string; sukses?: string }>;
}) {
  const session = await requireRole(ROLE_LIHAT_FASILITAS);
  await requireFitur(session.madrasahId, "INVENTARIS");
  const madrasahId = session.madrasahId;
  const { q, error, sukses } = await searchParams;
  const bolehTulis = ROLE_TULIS_INVENTARIS_SURAT.includes(session.role);

  const [asetList, pinjamAktif] = await Promise.all([
    prisma.aset.findMany({
      where: {
        madrasahId, deletedAt: null,
        ...(q ? { OR: [
          { nama: { contains: q, mode: "insensitive" } },
          { kode: { contains: q, mode: "insensitive" } },
          { kategori: { contains: q, mode: "insensitive" } },
        ] } : {}),
      },
      orderBy: { kode: "asc" },
    }),
    prisma.peminjamanAset.groupBy({
      by: ["asetId"],
      where: { madrasahId, tanggalKembali: null },
      _sum: { jumlah: true },
    }),
  ]);
  const dipinjamMap = new Map(pinjamAktif.map((p) => [p.asetId, p._sum.jumlah ?? 0]));
  const perKondisi = KONDISI_LIST.map((k) => ({
    label: `Aset ${KONDISI_LABEL[k]}`,
    nilai: asetList.filter((a) => a.kondisi === k).reduce((t, a) => t + a.jumlah, 0),
  }));

  return (
    <div>
      <PageTitle title="Inventaris" description="Daftar aset dan barang milik madrasah." />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <div className="mb-4 flex gap-2 text-sm">
        <span className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white">Daftar Aset</span>
        <Link href="/inventaris/peminjaman" className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50">Peminjaman</Link>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card>
          <p className="text-sm text-slate-500">Jenis Aset</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950 tabular-nums">{asetList.length}</p>
        </Card>
        {perKondisi.map((r) => (
          <Card key={r.label}>
            <p className="text-sm text-slate-500">{r.label}</p>
            <p className="mt-1 text-2xl font-bold text-emerald-950 tabular-nums">{r.nilai}</p>
          </Card>
        ))}
      </div>
      <Card>
        <form method="get" className="mb-4 flex gap-2">
          <input name="q" defaultValue={q ?? ""} placeholder="Cari kode, nama, atau kategori..." className={inputClass} />
          <button type="submit" className={buttonClass}>Cari</button>
        </form>
        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
            <thead><tr>
              <th className={thClass}>Kode</th><th className={thClass}>Nama</th>
              <th className={thClass}>Kategori</th><th className={thClass}>Lokasi</th>
              <th className={thClass}>Kondisi</th><th className={thClass}>Jumlah</th>
              <th className={thClass}>Dipinjam</th><th className={thClass}>Tersedia</th>
              {bolehTulis ? <th className={thClass}>Aksi</th> : null}
            </tr></thead>
            <tbody>
              {asetList.length === 0 ? (
                <EmptyRow colSpan={bolehTulis ? 9 : 8} text="Belum ada aset tercatat." />
              ) : asetList.map((a) => {
                const dipinjam = dipinjamMap.get(a.id) ?? 0;
                return (
                  <tr key={a.id}>
                    <td className={tdClass}>{a.kode}</td>
                    <td className={tdClass}>
                      <span className="font-medium">{a.nama}</span>
                      {a.tahunPerolehan || a.sumberDana ? (
                        <span className="block text-xs text-slate-500">
                          {[a.tahunPerolehan, a.sumberDana].filter(Boolean).join(" · ")}
                        </span>
                      ) : null}
                    </td>
                    <td className={tdClass}>{a.kategori ?? "-"}</td>
                    <td className={tdClass}>{a.lokasi ?? "-"}</td>
                    <td className={tdClass}>{KONDISI_LABEL[a.kondisi]}</td>
                    <td className={tdClass}>{a.jumlah}</td>
                    <td className={tdClass}>{dipinjam}</td>
                    <td className={tdClass}>{a.jumlah - dipinjam}</td>
                    {bolehTulis ? (
                      <td className={tdClass}>
                        <EditHapus jenis="Aset" nama={a.nama} idValue={a.id} editAction={ubahAset} hapusAction={hapusAset}>
                          <Field label="Kode"><input name="kode" required defaultValue={a.kode} className={inputClass} /></Field>
                          <Field label="Nama"><input name="nama" required defaultValue={a.nama} className={inputClass} /></Field>
                          <Field label="Kategori"><input name="kategori" defaultValue={a.kategori ?? ""} className={inputClass} /></Field>
                          <Field label="Jumlah"><input name="jumlah" type="number" min={1} required defaultValue={a.jumlah} className={inputClass} /></Field>
                          <Field label="Kondisi">
                            <select name="kondisi" defaultValue={a.kondisi} className={inputClass}>
                              {KONDISI_LIST.map((k) => <option key={k} value={k}>{KONDISI_LABEL[k]}</option>)}
                            </select>
                          </Field>
                          <Field label="Lokasi"><input name="lokasi" defaultValue={a.lokasi ?? ""} className={inputClass} /></Field>
                          <Field label="Tahun Perolehan"><input name="tahunPerolehan" type="number" defaultValue={a.tahunPerolehan ?? ""} className={inputClass} /></Field>
                          <Field label="Sumber Dana"><input name="sumberDana" defaultValue={a.sumberDana ?? ""} className={inputClass} /></Field>
                        </EditHapus>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      {bolehTulis ? (
        <div className="mt-6">
          <Card>
            <h2 className="mb-4 font-semibold text-emerald-950">Tambah Aset</h2>
            <form action={tambahAset} className="grid gap-4 md:grid-cols-3">
              <Field label="Kode"><input name="kode" required className={inputClass} placeholder="INV-001" /></Field>
              <Field label="Nama"><input name="nama" required className={inputClass} /></Field>
              <Field label="Kategori"><input name="kategori" className={inputClass} /></Field>
              <Field label="Jumlah"><input name="jumlah" type="number" min={1} defaultValue={1} className={inputClass} /></Field>
              <Field label="Kondisi">
                <select name="kondisi" className={inputClass} defaultValue="BAIK">
                  {KONDISI_LIST.map((k) => <option key={k} value={k}>{KONDISI_LABEL[k]}</option>)}
                </select>
              </Field>
              <Field label="Lokasi"><input name="lokasi" className={inputClass} /></Field>
              <Field label="Tahun Perolehan"><input name="tahunPerolehan" type="number" className={inputClass} /></Field>
              <Field label="Sumber Dana"><input name="sumberDana" className={inputClass} placeholder="BOS, yayasan, donasi..." /></Field>
              <div className="flex items-end"><button type="submit" className={buttonClass}>Tambah Aset</button></div>
            </form>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
