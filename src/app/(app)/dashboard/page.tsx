import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  formatTanggal,
  hariDariTanggal,
  menitKeJam,
  parseTanggal,
  tanggalHariIni,
} from "@/lib/kegiatan";
import { redirect } from "next/navigation";
import { requireSession, ROLE_LABEL } from "@/lib/auth";
import {
  Card,
  EmptyRow,
  ErrorBanner,
  PageTitle,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await requireSession();
  if (session.role === "SISWA" || session.role === "WALI_MURID") {
    redirect("/portal");
  }
  const { error } = await searchParams;
  const banner =
    error === "akses-ditolak"
      ? "Anda tidak memiliki akses ke halaman tersebut."
      : error;

  // Super admin tanpa membership: dashboard platform.
  if (!session.madrasahId) {
    const [madrasahList, totalPengguna] = await Promise.all([
      prisma.madrasah.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { memberships: true, siswa: true, guru: true } },
        },
      }),
      prisma.user.count({ where: { deletedAt: null } }),
    ]);
    return (
      <>
        <PageTitle
          title="Dashboard Platform"
          description={`Selamat datang, ${session.nama}. Total pengguna terdaftar: ${totalPengguna}.`}
        />
        <ErrorBanner message={banner} />
        <Card>
          <h2 className="mb-3 font-semibold">Madrasah Terdaftar</h2>
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Nama</th>
                <th className={thClass}>Slug</th>
                <th className={thClass}>Pengguna</th>
                <th className={thClass}>Guru</th>
                <th className={thClass}>Siswa</th>
                <th className={thClass}>Status</th>
              </tr>
            </thead>
            <tbody>
              {madrasahList.length === 0 ? (
                <EmptyRow colSpan={6} text="Belum ada madrasah terdaftar." />
              ) : (
                madrasahList.map((m) => (
                  <tr key={m.id}>
                    <td className={tdClass}>{m.nama}</td>
                    <td className={tdClass}>{m.slug}</td>
                    <td className={tdClass}>{m._count.memberships}</td>
                    <td className={tdClass}>{m._count.guru}</td>
                    <td className={tdClass}>{m._count.siswa}</td>
                    <td className={tdClass}>{m.isAktif ? "Aktif" : "Nonaktif"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      </>
    );
  }

  // Dashboard tenant: semua hitungan terfilter madrasahId dari sesi.
  const madrasahId = session.madrasahId;
  const tanggalStr = tanggalHariIni();
  const tanggal = parseTanggal(tanggalStr)!;
  const [siswa, guru, rombel, mapel, tahunAktif, semesterAktif] =
    await Promise.all([
      prisma.siswa.count({
        where: { madrasahId, deletedAt: null, status: "AKTIF" },
      }),
      prisma.guru.count({
        where: { madrasahId, deletedAt: null, isAktif: true },
      }),
      prisma.rombel.count({ where: { madrasahId, deletedAt: null } }),
      prisma.mataPelajaran.count({ where: { madrasahId, deletedAt: null } }),
      prisma.tahunAjaran.findFirst({
        where: { madrasahId, isAktif: true, deletedAt: null },
      }),
      prisma.semester.findFirst({
        where: { madrasahId, isAktif: true, deletedAt: null },
      }),
    ]);

  const [jadwalHariIni, absensiHariIni, agendaBerikutnya] = await Promise.all([
    tahunAktif && semesterAktif
      ? prisma.jadwalPelajaran.findMany({
          where: {
            madrasahId,
            tahunAjaranId: tahunAktif.id,
            semesterId: semesterAktif.id,
            hari: hariDariTanggal(tanggalStr),
          },
          orderBy: { jamMulaiMenit: "asc" },
          take: 8,
          include: { rombel: true, mataPelajaran: true, guru: true, ruang: true },
        })
      : Promise.resolve([]),
    prisma.absensiSiswa.groupBy({
      by: ["status"],
      where: { madrasahId, tanggal },
      _count: { _all: true },
    }),
    prisma.agendaMadrasah.findFirst({
      where: {
        madrasahId,
        OR: [{ tanggalMulai: { gte: tanggal } }, { tanggalSelesai: { gte: tanggal } }],
      },
      orderBy: { tanggalMulai: "asc" },
    }),
  ]);
  const totalAbsensi = absensiHariIni.reduce((n, a) => n + a._count._all, 0);
  const hadirHariIni =
    absensiHariIni.find((a) => a.status === "HADIR")?._count._all ?? 0;

  const kartu = [
    { label: "Siswa Aktif", nilai: siswa },
    { label: "Guru Aktif", nilai: guru },
    { label: "Rombel", nilai: rombel },
    { label: "Mata Pelajaran", nilai: mapel },
  ];

  return (
    <>
      <PageTitle
        title={`Dashboard ${session.madrasahNama ?? ""}`}
        description={`Selamat datang, ${session.nama} (${session.role ? ROLE_LABEL[session.role] : ""}). Tahun ajaran aktif: ${tahunAktif?.nama ?? "belum diatur"}${semesterAktif ? `, semester ${semesterAktif.tipe === "GANJIL" ? "Ganjil" : "Genap"}` : ""}.`}
      />
      <ErrorBanner message={banner} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kartu.map((k) => (
          <Card key={k.label}>
            <p className="text-sm text-slate-600">{k.label}</p>
            <p className="mt-1 text-3xl font-bold text-emerald-900">
              {k.nilai}
            </p>
          </Card>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Jadwal Hari Ini</h2>
            <Link href="/jadwal" className="text-sm font-semibold text-emerald-700 underline">
              Lihat jadwal
            </Link>
          </div>
          {jadwalHariIni.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada jadwal hari ini.</p>
          ) : (
            <ul className="space-y-2 text-sm text-slate-800">
              {jadwalHariIni.map((j) => (
                <li key={j.id}>
                  <strong>
                    {menitKeJam(j.jamMulaiMenit)}–{menitKeJam(j.jamSelesaiMenit)}
                  </strong>{" "}
                  {j.mataPelajaran.nama} · {j.rombel.nama} · {j.guru.nama}
                  {j.ruang ? ` · ${j.ruang.nama}` : ""}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Absensi &amp; Agenda</h2>
            <Link href="/absensi/siswa" className="text-sm font-semibold text-emerald-700 underline">
              Isi absensi
            </Link>
          </div>
          <p className="text-sm text-slate-800">
            Absensi siswa hari ini:{" "}
            {totalAbsensi === 0
              ? "belum diisi."
              : `${hadirHariIni} hadir dari ${totalAbsensi} tercatat.`}
          </p>
          <p className="mt-2 text-sm text-slate-800">
            Agenda berikutnya:{" "}
            {agendaBerikutnya
              ? `${agendaBerikutnya.judul} (${formatTanggal(agendaBerikutnya.tanggalMulai)})`
              : "belum ada."}{" "}
            <Link href="/kalender" className="font-semibold text-emerald-700 underline">
              Kalender
            </Link>
          </p>
        </Card>
      </div>
      {!tahunAktif ? (
        <p className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tahun ajaran aktif belum diatur. Buka menu Tahun Ajaran untuk
          menambah dan mengaktifkannya.
        </p>
      ) : null}
    </>
  );
}
