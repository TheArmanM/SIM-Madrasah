import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { formatTanggal } from "@/lib/kegiatan";
import {
  Card,
  EmptyRow,
  PageTitle,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

/** Ringkasan semua madrasah untuk super admin platform. */
export default async function AdminPlatformPage() {
  const session = await requireSession();
  if (!session.isSuperAdmin) redirect("/dashboard?error=akses-ditolak");

  const [madrasahList, totalPengguna] = await Promise.all([
    prisma.madrasah.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: {
            memberships: true,
            siswa: { where: { deletedAt: null, status: "AKTIF" } },
            guru: { where: { deletedAt: null, isAktif: true } },
            rombel: { where: { deletedAt: null } },
            pendaftarPPDB: true,
          },
        },
      },
    }),
    prisma.user.count({ where: { deletedAt: null } }),
  ]);
  const totalSiswa = madrasahList.reduce((n, m) => n + m._count.siswa, 0);
  const madrasahAktif = madrasahList.filter((m) => m.isAktif).length;

  const kartu = [
    { label: "Madrasah Terdaftar", nilai: madrasahList.length },
    { label: "Madrasah Aktif", nilai: madrasahAktif },
    { label: "Total Siswa Aktif", nilai: totalSiswa },
    { label: "Total Pengguna", nilai: totalPengguna },
  ];

  return (
    <>
      <PageTitle
        title="Admin Platform"
        description="Seluruh madrasah yang memakai platform SIM Madrasah."
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {kartu.map((k) => (
          <Card key={k.label}>
            <p className="text-sm text-slate-600">{k.label}</p>
            <p className="mt-1 text-3xl font-bold text-emerald-900">{k.nilai}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6">
        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">
            Daftar Madrasah
          </h2>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Madrasah</th>
                  <th className={thClass}>Pengguna</th>
                  <th className={thClass}>Siswa Aktif</th>
                  <th className={thClass}>Guru Aktif</th>
                  <th className={thClass}>Rombel</th>
                  <th className={thClass}>Pendaftar PPDB</th>
                  <th className={thClass}>Terdaftar</th>
                  <th className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody>
                {madrasahList.length === 0 ? (
                  <EmptyRow colSpan={8} text="Belum ada madrasah terdaftar." />
                ) : (
                  madrasahList.map((m) => (
                    <tr key={m.id}>
                      <td className={tdClass}>
                        <span className="font-medium">{m.nama}</span>
                        <span className="block text-xs text-slate-500">
                          /ppdb/{m.slug}
                          {m.npsn ? ` · NPSN ${m.npsn}` : ""}
                        </span>
                      </td>
                      <td className={tdClass}>{m._count.memberships}</td>
                      <td className={tdClass}>{m._count.siswa}</td>
                      <td className={tdClass}>{m._count.guru}</td>
                      <td className={tdClass}>{m._count.rombel}</td>
                      <td className={tdClass}>{m._count.pendaftarPPDB}</td>
                      <td className={tdClass}>{formatTanggal(m.createdAt)}</td>
                      <td className={tdClass}>
                        {m.isAktif ? "Aktif" : "Nonaktif"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
