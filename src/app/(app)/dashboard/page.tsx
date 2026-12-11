import { prisma } from "@/lib/prisma";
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
      {!tahunAktif ? (
        <p className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tahun ajaran aktif belum diatur. Buka menu Tahun Ajaran untuk
          menambah dan mengaktifkannya.
        </p>
      ) : null}
    </>
  );
}
