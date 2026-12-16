import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  formatTanggal,
  parseTanggal,
  STATUS_ABSENSI_LABEL,
  STATUS_ABSENSI_LIST,
  tanggalHariIni,
} from "@/lib/kegiatan";
import { formatRupiah, sisaTagihan } from "@/lib/keuangan";
import { STATUS_PENDAFTAR_LABEL, STATUS_PENDAFTAR_LIST } from "@/lib/ppdb";
import { PrintButton } from "@/components/print-button";
import { Card, PageTitle } from "@/components/ui";

export default async function LaporanPage() {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH"]);
  const madrasahId = session.madrasahId;
  const hariIniStr = tanggalHariIni();
  const hariIni = parseTanggal(hariIniStr)!;
  const [tahun, bulan] = hariIniStr.split("-").map(Number);
  const awalBulan = new Date(Date.UTC(tahun, bulan - 1, 1));
  const awalBulanBerikut = new Date(Date.UTC(tahun, bulan, 1));
  const namaBulan = new Intl.DateTimeFormat("id-ID", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(awalBulan);

  const [
    siswaAktif,
    guruAktif,
    rombel,
    penggunaAktif,
    absensiHariIni,
    absensiGuruHariIni,
    tagihanList,
    kasBulanIni,
    ppdbPerStatus,
    pinjamBukuAktif,
    pinjamBukuTerlambat,
    pinjamAsetAktif,
    pengumumanAktif,
  ] = await Promise.all([
    prisma.siswa.count({
      where: { madrasahId, deletedAt: null, status: "AKTIF" },
    }),
    prisma.guru.count({
      where: { madrasahId, deletedAt: null, isAktif: true },
    }),
    prisma.rombel.count({ where: { madrasahId, deletedAt: null } }),
    prisma.membership.count({ where: { madrasahId, isAktif: true } }),
    prisma.absensiSiswa.groupBy({
      by: ["status"],
      where: { madrasahId, tanggal: hariIni },
      _count: { _all: true },
    }),
    prisma.absensiGuru.groupBy({
      by: ["status"],
      where: { madrasahId, tanggal: hariIni },
      _count: { _all: true },
    }),
    prisma.tagihan.findMany({
      where: { madrasahId, status: { not: "BATAL" } },
      select: {
        nominal: true,
        diskon: true,
        pembayaran: { select: { jumlah: true, voidedAt: true } },
      },
    }),
    prisma.kasTransaksi.groupBy({
      by: ["jenis"],
      where: {
        madrasahId,
        tanggal: { gte: awalBulan, lt: awalBulanBerikut },
      },
      _sum: { jumlah: true },
    }),
    prisma.pendaftarPPDB.groupBy({
      by: ["status"],
      where: { madrasahId },
      _count: { _all: true },
    }),
    prisma.peminjamanBuku.count({
      where: { madrasahId, status: { in: ["DIPINJAM", "TERLAMBAT"] } },
    }),
    prisma.peminjamanBuku.count({
      where: {
        madrasahId,
        status: { in: ["DIPINJAM", "TERLAMBAT"] },
        tanggalJatuhTempo: { lt: hariIni },
      },
    }),
    prisma.peminjamanAset.count({
      where: { madrasahId, tanggalKembali: null },
    }),
    prisma.pengumuman.count({ where: { madrasahId, isAktif: true } }),
  ]);

  const totalTagihan = tagihanList.reduce(
    (total, t) => total + Math.max(0, t.nominal - t.diskon),
    0,
  );
  const tunggakan = tagihanList.reduce(
    (total, t) => total + sisaTagihan(t),
    0,
  );
  const kasMasuk =
    kasBulanIni.find((k) => k.jenis === "MASUK")?._sum.jumlah ?? 0;
  const kasKeluar =
    kasBulanIni.find((k) => k.jenis === "KELUAR")?._sum.jumlah ?? 0;
  const totalAbsensiSiswa = absensiHariIni.reduce(
    (n, a) => n + a._count._all,
    0,
  );
  const hadirSiswa =
    (absensiHariIni.find((a) => a.status === "HADIR")?._count._all ?? 0) +
    (absensiHariIni.find((a) => a.status === "TERLAMBAT")?._count._all ?? 0);
  const totalAbsensiGuru = absensiGuruHariIni.reduce(
    (n, a) => n + a._count._all,
    0,
  );
  const hadirGuru =
    (absensiGuruHariIni.find((a) => a.status === "HADIR")?._count._all ?? 0) +
    (absensiGuruHariIni.find((a) => a.status === "TERLAMBAT")?._count._all ?? 0);
  const totalPendaftar = ppdbPerStatus.reduce((n, p) => n + p._count._all, 0);

  const kartu = [
    { label: "Siswa Aktif", nilai: String(siswaAktif) },
    { label: "Guru Aktif", nilai: String(guruAktif) },
    { label: "Rombel", nilai: String(rombel) },
    { label: "Pengguna Aktif", nilai: String(penggunaAktif) },
  ];

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <PageTitle
          title="Laporan Eksekutif"
          description={`${session.madrasahNama ?? "Madrasah"} · ${formatTanggal(hariIni)}`}
        />
        <PrintButton label="Cetak Laporan" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {kartu.map((k) => (
          <Card key={k.label}>
            <p className="text-sm text-slate-600">{k.label}</p>
            <p className="mt-1 text-3xl font-bold text-emerald-900 tabular-nums">{k.nilai}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">
            Kehadiran Hari Ini
          </h2>
          <p className="text-sm text-slate-800">
            Siswa:{" "}
            {totalAbsensiSiswa === 0
              ? "absensi belum diisi."
              : `${hadirSiswa} hadir/terlambat dari ${totalAbsensiSiswa} tercatat (${Math.round((hadirSiswa / totalAbsensiSiswa) * 100)}%).`}
          </p>
          {totalAbsensiSiswa > 0 ? (
            <ul className="mt-2 space-y-1 text-sm text-slate-700">
              {STATUS_ABSENSI_LIST.map((status) => (
                <li key={status} className="flex justify-between">
                  <span>{STATUS_ABSENSI_LABEL[status]}</span>
                  <strong>
                    {absensiHariIni.find((a) => a.status === status)?._count
                      ._all ?? 0}
                  </strong>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-3 text-sm text-slate-800">
            Guru:{" "}
            {totalAbsensiGuru === 0
              ? "absensi belum diisi."
              : `${hadirGuru} hadir/terlambat dari ${totalAbsensiGuru} tercatat.`}
          </p>
          <p className="mt-3 text-sm">
            <Link href="/absensi/siswa" className="font-semibold text-emerald-700 underline print:hidden">
              Lihat absensi siswa
            </Link>
          </p>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">
            Keuangan &amp; Kas {namaBulan}
          </h2>
          <ul className="space-y-1 text-sm text-slate-800">
            <li className="flex justify-between">
              <span>Total tagihan</span>
              <strong>{formatRupiah(totalTagihan)}</strong>
            </li>
            <li className="flex justify-between">
              <span>Tunggakan</span>
              <strong className={tunggakan > 0 ? "text-red-700" : ""}>
                {formatRupiah(tunggakan)}
              </strong>
            </li>
            <li className="flex justify-between">
              <span>Kas masuk bulan ini</span>
              <strong>{formatRupiah(kasMasuk)}</strong>
            </li>
            <li className="flex justify-between">
              <span>Kas keluar bulan ini</span>
              <strong>{formatRupiah(kasKeluar)}</strong>
            </li>
            <li className="flex justify-between border-t border-slate-100 pt-1">
              <span>Saldo kas bulan ini</span>
              <strong>{formatRupiah(kasMasuk - kasKeluar)}</strong>
            </li>
          </ul>
          <p className="mt-3 text-sm">
            <Link href="/keuangan" className="font-semibold text-emerald-700 underline print:hidden">
              Lihat keuangan
            </Link>
          </p>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">
            PPDB per Status ({totalPendaftar} pendaftar)
          </h2>
          {totalPendaftar === 0 ? (
            <p className="text-sm text-slate-500">Belum ada pendaftar PPDB.</p>
          ) : (
            <ul className="space-y-1 text-sm text-slate-800">
              {STATUS_PENDAFTAR_LIST.map((status) => (
                <li key={status} className="flex justify-between">
                  <span>{STATUS_PENDAFTAR_LABEL[status]}</span>
                  <strong>
                    {ppdbPerStatus.find((p) => p.status === status)?._count
                      ._all ?? 0}
                  </strong>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm">
            <Link href="/ppdb" className="font-semibold text-emerald-700 underline print:hidden">
              Lihat PPDB
            </Link>
          </p>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">
            Perpustakaan, Inventaris &amp; Pengumuman
          </h2>
          <ul className="space-y-1 text-sm text-slate-800">
            <li className="flex justify-between">
              <span>Buku sedang dipinjam</span>
              <strong>{pinjamBukuAktif}</strong>
            </li>
            <li className="flex justify-between">
              <span>Peminjaman buku terlambat</span>
              <strong className={pinjamBukuTerlambat > 0 ? "text-red-700" : ""}>
                {pinjamBukuTerlambat}
              </strong>
            </li>
            <li className="flex justify-between">
              <span>Aset sedang dipinjam</span>
              <strong>{pinjamAsetAktif}</strong>
            </li>
            <li className="flex justify-between">
              <span>Pengumuman aktif</span>
              <strong>{pengumumanAktif}</strong>
            </li>
          </ul>
          <p className="mt-3 flex gap-4 text-sm print:hidden">
            <Link href="/perpustakaan/peminjaman" className="font-semibold text-emerald-700 underline">
              Peminjaman buku
            </Link>
            <Link href="/inventaris/peminjaman" className="font-semibold text-emerald-700 underline">
              Peminjaman aset
            </Link>
          </p>
        </Card>
      </div>
    </>
  );
}
