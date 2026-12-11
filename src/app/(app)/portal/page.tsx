import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  formatTanggal,
  hariDariTanggal,
  HARI_LABEL,
  menitKeJam,
  STATUS_ABSENSI_LABEL,
  STATUS_ABSENSI_LIST,
  tanggalHariIni,
} from "@/lib/kegiatan";
import {
  formatNilai,
  konteksAktif,
  nilaiAkhirSiswa,
  predikat,
  rekapNilaiRombel,
} from "@/lib/nilai";
import {
  formatRupiah,
  sisaTagihan,
  STATUS_TAGIHAN_LABEL,
} from "@/lib/keuangan";
import { TARGET_LABEL, targetUntukRole } from "@/lib/notifikasi";
import {
  Card,
  EmptyRow,
  PageTitle,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

/**
 * Portal siswa/wali: identitas siswa SELALU diturunkan dari membership
 * akun yang login, tidak pernah dari input. Parameter siswaId hanya
 * memilih di antara anak yang memang tertaut ke akun wali tersebut.
 */
export default async function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{ siswaId?: string }>;
}) {
  const session = await requireRole(["SISWA", "WALI_MURID"]);
  const madrasahId = session.madrasahId;
  const { siswaId: siswaIdDipilih } = await searchParams;

  const membership = await prisma.membership.findFirst({
    where: {
      madrasahId,
      userId: session.userId,
      role: session.role,
      isAktif: true,
    },
    select: { siswaId: true, waliMuridId: true },
  });

  let siswaIds: string[] = [];
  if (session.role === "SISWA") {
    const siswa = await prisma.siswa.findFirst({
      where: {
        madrasahId,
        deletedAt: null,
        OR: [
          ...(membership?.siswaId ? [{ id: membership.siswaId }] : []),
          { userId: session.userId },
        ],
      },
      select: { id: true },
    });
    siswaIds = siswa ? [siswa.id] : [];
  } else {
    const waliList = await prisma.waliMurid.findMany({
      where: {
        madrasahId,
        deletedAt: null,
        OR: [
          ...(membership?.waliMuridId
            ? [{ id: membership.waliMuridId }]
            : []),
          { userId: session.userId },
        ],
      },
      select: { siswaId: true },
    });
    siswaIds = [...new Set(waliList.map((w) => w.siswaId))];
  }

  const [pengumumanList, notifikasiList, belumDibaca] = await Promise.all([
    prisma.pengumuman.findMany({
      where: {
        madrasahId,
        isAktif: true,
        target: { in: targetUntukRole(session.role) },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { dibuatOleh: { select: { nama: true } } },
    }),
    prisma.notifikasi.findMany({
      where: { madrasahId, userId: session.userId },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.notifikasi.count({
      where: { madrasahId, userId: session.userId, dibacaAt: null },
    }),
  ]);

  const bagianKomunikasi = (
    <div className="mt-6 grid gap-4 sm:gap-6 lg:grid-cols-2">
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-emerald-950">Pengumuman</h2>
          <Link href="/pengumuman" className="text-sm font-semibold text-emerald-700 underline">
            Semua pengumuman
          </Link>
        </div>
        {pengumumanList.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada pengumuman.</p>
        ) : (
          <ul className="space-y-3 text-sm">
            {pengumumanList.map((p) => (
              <li key={p.id}>
                <p className="font-medium text-slate-900">
                  {p.judul}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    · {TARGET_LABEL[p.target]} · {formatTanggal(p.createdAt)}
                  </span>
                </p>
                <p className="whitespace-pre-line text-slate-700">{p.isi}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-emerald-950">
            Notifikasi{belumDibaca > 0 ? ` (${belumDibaca} belum dibaca)` : ""}
          </h2>
          <Link href="/notifikasi" className="text-sm font-semibold text-emerald-700 underline">
            Semua notifikasi
          </Link>
        </div>
        {notifikasiList.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada notifikasi.</p>
        ) : (
          <ul className="space-y-3 text-sm">
            {notifikasiList.map((n) => (
              <li key={n.id} className={n.dibacaAt ? "text-slate-600" : ""}>
                <p className="font-medium text-slate-900">
                  {n.judul}
                  {!n.dibacaAt ? (
                    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                      Baru
                    </span>
                  ) : null}
                </p>
                <p className="text-slate-700">{n.isi}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );

  if (siswaIds.length === 0) {
    return (
      <>
        <PageTitle
          title="Portal Saya"
          description={`Selamat datang, ${session.nama}.`}
        />
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Akun Anda belum ditautkan ke data{" "}
          {session.role === "SISWA" ? "siswa" : "wali murid"} oleh admin
          madrasah, sehingga data akademik belum dapat ditampilkan. Silakan
          hubungi admin/tata usaha madrasah.
        </p>
        {bagianKomunikasi}
      </>
    );
  }

  const siswaTerpilihId =
    siswaIdDipilih && siswaIds.includes(siswaIdDipilih)
      ? siswaIdDipilih
      : siswaIds[0];

  const { tahunAjaran, semester } = await konteksAktif(madrasahId);
  const siswaList = await prisma.siswa.findMany({
    where: { madrasahId, id: { in: siswaIds }, deletedAt: null },
    orderBy: { nama: "asc" },
    select: { id: true, nama: true },
  });
  const siswa = await prisma.siswa.findFirst({
    where: { id: siswaTerpilihId, madrasahId, deletedAt: null },
    include: {
      waliMurid: { where: { deletedAt: null }, select: { nama: true, hubungan: true, telepon: true } },
      penempatanSiswa: {
        where: tahunAjaran ? { tahunAjaranId: tahunAjaran.id } : undefined,
        include: {
          rombel: {
            include: {
              tingkat: { include: { jenjang: true } },
              waliKelas: { select: { nama: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });
  if (!siswa) {
    return (
      <>
        <PageTitle title="Portal Saya" />
        <p className="text-sm text-slate-600">Data siswa tidak ditemukan.</p>
        {bagianKomunikasi}
      </>
    );
  }
  const penempatan = siswa.penempatanSiswa[0] ?? null;
  const rombel = penempatan?.rombel ?? null;

  const hariIniStr = tanggalHariIni();
  const hariIni = hariDariTanggal(hariIniStr);
  const [jadwalHariIni, absensiRekap, tagihanList] = await Promise.all([
    rombel && tahunAjaran && semester
      ? prisma.jadwalPelajaran.findMany({
          where: {
            madrasahId,
            tahunAjaranId: tahunAjaran.id,
            semesterId: semester.id,
            rombelId: rombel.id,
            hari: hariIni,
          },
          orderBy: { jamMulaiMenit: "asc" },
          include: {
            mataPelajaran: { select: { nama: true } },
            guru: { select: { nama: true } },
            ruang: { select: { nama: true } },
          },
        })
      : Promise.resolve([]),
    prisma.absensiSiswa.groupBy({
      by: ["status"],
      where: {
        madrasahId,
        siswaId: siswa.id,
        ...(tahunAjaran?.tanggalMulai && tahunAjaran?.tanggalSelesai
          ? {
              tanggal: {
                gte: tahunAjaran.tanggalMulai,
                lte: tahunAjaran.tanggalSelesai,
              },
            }
          : {}),
      },
      _count: { _all: true },
    }),
    prisma.tagihan.findMany({
      where: { madrasahId, siswaId: siswa.id, status: { not: "BATAL" } },
      orderBy: [{ jatuhTempo: "asc" }, { createdAt: "desc" }],
      take: 20,
      include: {
        jenisTagihan: { select: { nama: true } },
        pembayaran: { select: { jumlah: true, voidedAt: true } },
      },
    }),
  ]);

  let nilaiList: Awaited<ReturnType<typeof nilaiAkhirSiswa>> = [];
  let peringkat: number | null = null;
  let totalSiswaRombel = 0;
  let rataRata: number | null = null;
  if (rombel && semester && tahunAjaran) {
    nilaiList = await nilaiAkhirSiswa({
      madrasahId,
      semesterId: semester.id,
      rombelId: rombel.id,
      siswaId: siswa.id,
    });
    const rekap = await rekapNilaiRombel({
      madrasahId,
      semesterId: semester.id,
      rombelId: rombel.id,
      tahunAjaranId: tahunAjaran.id,
    });
    const idx = rekap.baris.findIndex((b) => b.siswaId === siswa.id);
    if (idx >= 0 && rekap.baris[idx].rataRata !== null) {
      peringkat = idx + 1;
      rataRata = rekap.baris[idx].rataRata;
    }
    totalSiswaRombel = rekap.baris.length;
  }

  const tunggakan = tagihanList.reduce((total, t) => total + sisaTagihan(t), 0);
  const totalAbsensi = absensiRekap.reduce((n, a) => n + a._count._all, 0);

  return (
    <>
      <PageTitle
        title="Portal Saya"
        description={`Selamat datang, ${session.nama} · ${session.madrasahNama ?? ""}${tahunAjaran ? ` · Tahun ajaran ${tahunAjaran.nama}` : ""}${semester ? ` · Semester ${semester.tipe === "GANJIL" ? "Ganjil" : "Genap"}` : ""}.`}
      />

      {siswaList.length > 1 ? (
        <div className="mb-6 flex flex-wrap gap-2">
          {siswaList.map((s) => (
            <Link
              key={s.id}
              href={`/portal?siswaId=${s.id}`}
              className={
                s.id === siswa.id
                  ? "rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white"
                  : "rounded-lg border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-800"
              }
            >
              {s.nama}
            </Link>
          ))}
        </div>
      ) : null}

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">Profil Siswa</h2>
          <dl className="space-y-1 text-sm text-slate-800">
            <div><dt className="inline font-medium">Nama: </dt><dd className="inline">{siswa.nama}</dd></div>
            {siswa.nis ? <div><dt className="inline font-medium">NIS: </dt><dd className="inline">{siswa.nis}</dd></div> : null}
            {siswa.nisn ? <div><dt className="inline font-medium">NISN: </dt><dd className="inline">{siswa.nisn}</dd></div> : null}
            <div>
              <dt className="inline font-medium">Rombel: </dt>
              <dd className="inline">
                {rombel
                  ? `${rombel.tingkat.jenjang.kode} · ${rombel.tingkat.nama} · ${rombel.nama}`
                  : "belum ditempatkan"}
              </dd>
            </div>
            {rombel?.waliKelas ? (
              <div><dt className="inline font-medium">Wali kelas: </dt><dd className="inline">{rombel.waliKelas.nama}</dd></div>
            ) : null}
            {siswa.waliMurid.map((w, i) => (
              <div key={i}>
                <dt className="inline font-medium">Wali: </dt>
                <dd className="inline">
                  {w.nama}
                  {w.hubungan ? ` (${w.hubungan})` : ""}
                  {w.telepon ? ` · ${w.telepon}` : ""}
                </dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">
            Jadwal Hari Ini ({HARI_LABEL[hariIni]})
          </h2>
          {jadwalHariIni.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada jadwal pelajaran hari ini.</p>
          ) : (
            <ul className="space-y-2 text-sm text-slate-800">
              {jadwalHariIni.map((j) => (
                <li key={j.id}>
                  <strong>
                    {menitKeJam(j.jamMulaiMenit)}–{menitKeJam(j.jamSelesaiMenit)}
                  </strong>{" "}
                  {j.mataPelajaran.nama} · {j.guru.nama}
                  {j.ruang ? ` · ${j.ruang.nama}` : ""}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">
            Kehadiran{tahunAjaran ? ` ${tahunAjaran.nama}` : ""}
          </h2>
          {totalAbsensi === 0 ? (
            <p className="text-sm text-slate-500">Belum ada catatan absensi.</p>
          ) : (
            <ul className="space-y-1 text-sm text-slate-800">
              {STATUS_ABSENSI_LIST.map((status) => {
                const jumlah =
                  absensiRekap.find((a) => a.status === status)?._count._all ?? 0;
                return (
                  <li key={status} className="flex justify-between">
                    <span>{STATUS_ABSENSI_LABEL[status]}</span>
                    <strong>{jumlah} hari</strong>
                  </li>
                );
              })}
              <li className="flex justify-between border-t border-slate-100 pt-1">
                <span>Total tercatat</span>
                <strong>{totalAbsensi} hari</strong>
              </li>
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-1 font-semibold text-emerald-950">Nilai Semester Ini</h2>
          <p className="mb-3 text-sm text-slate-600">
            {rataRata !== null
              ? `Rata-rata ${formatNilai(rataRata)}${peringkat ? ` · peringkat ${peringkat} dari ${totalSiswaRombel} siswa rombel` : ""}.`
              : "Nilai akhir belum tersedia."}
          </p>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Mata Pelajaran</th>
                <th className={thClass}>Nilai Akhir</th>
                <th className={thClass}>Predikat</th>
                <th className={thClass}>KKM</th>
                <th className={thClass}>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {nilaiList.length === 0 ? (
                <EmptyRow colSpan={5} text="Belum ada komponen nilai untuk rombel ini." />
              ) : (
                nilaiList.map((n) => (
                  <tr key={n.mataPelajaranId}>
                    <td className={tdClass}>{n.nama}</td>
                    <td className={tdClass}>{formatNilai(n.nilaiAkhir)}</td>
                    <td className={tdClass}>
                      {n.nilaiAkhir === null ? "—" : predikat(n.nilaiAkhir)}
                    </td>
                    <td className={tdClass}>{n.kkm}</td>
                    <td className={tdClass}>
                      {n.tuntas === null ? "—" : n.tuntas ? "Tuntas" : "Belum tuntas"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </Card>

        <Card>
          <h2 className="mb-1 font-semibold text-emerald-950">Tagihan</h2>
          <p className="mb-3 text-sm text-slate-600">
            Total tunggakan:{" "}
            <strong className={tunggakan > 0 ? "text-red-700" : "text-emerald-800"}>
              {formatRupiah(tunggakan)}
            </strong>
          </p>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Tagihan</th>
                <th className={thClass}>Periode</th>
                <th className={thClass}>Sisa</th>
                <th className={thClass}>Status</th>
              </tr>
            </thead>
            <tbody>
              {tagihanList.length === 0 ? (
                <EmptyRow colSpan={4} text="Belum ada tagihan." />
              ) : (
                tagihanList.map((t) => (
                  <tr key={t.id}>
                    <td className={tdClass}>
                      {t.jenisTagihan.nama}
                      {t.jatuhTempo ? (
                        <span className="block text-xs text-slate-500">
                          Jatuh tempo {formatTanggal(t.jatuhTempo)}
                        </span>
                      ) : null}
                    </td>
                    <td className={tdClass}>{t.periodeLabel}</td>
                    <td className={tdClass}>{formatRupiah(sisaTagihan(t))}</td>
                    <td className={tdClass}>{STATUS_TAGIHAN_LABEL[t.status]}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </Card>
      </div>

      {bagianKomunikasi}
    </>
  );
}
