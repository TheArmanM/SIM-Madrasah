import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  buttonClass, Card, EmptyRow, Field, inputClass, PageTitle,
  tableClass, tdClass, thClass,
} from "@/components/ui";

function detailRingkas(detail: unknown): string {
  if (!detail || typeof detail !== "object") return "—";
  const teks = Object.entries(detail as Record<string, unknown>)
    .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(" · ");
  return teks.length > 160 ? `${teks.slice(0, 160)}…` : teks || "—";
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entitas?: string; aksi?: string }>;
}) {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH"]);
  const { entitas, aksi } = await searchParams;
  const madrasahId = session.madrasahId;

  const [daftar, entitasList, aksiList] = await Promise.all([
    prisma.auditLog.findMany({
      where: {
        madrasahId,
        ...(entitas ? { entitas } : {}),
        ...(aksi ? { aksi } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { user: { select: { nama: true, email: true } } },
    }),
    prisma.auditLog.findMany({
      where: { madrasahId },
      distinct: ["entitas"],
      select: { entitas: true },
      orderBy: { entitas: "asc" },
    }),
    prisma.auditLog.findMany({
      where: { madrasahId },
      distinct: ["aksi"],
      select: { aksi: true },
      orderBy: { aksi: "asc" },
    }),
  ]);
  const waktu = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short",
  });

  return (
    <>
      <PageTitle
        title="Audit Log"
        description="100 aktivitas terakhir di madrasah ini: siapa melakukan apa dan kapan."
      />
      <Card>
        <form method="get" className="mb-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Entitas">
            <select name="entitas" defaultValue={entitas ?? ""} className={inputClass}>
              <option value="">— Semua entitas —</option>
              {entitasList.map((e) => (
                <option key={e.entitas} value={e.entitas}>{e.entitas}</option>
              ))}
            </select>
          </Field>
          <Field label="Aksi">
            <select name="aksi" defaultValue={aksi ?? ""} className={inputClass}>
              <option value="">— Semua aksi —</option>
              {aksiList.map((a) => (
                <option key={a.aksi} value={a.aksi}>{a.aksi}</option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <button type="submit" className={buttonClass}>Filter</button>
          </div>
        </form>
        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
            <thead><tr>
              <th className={thClass}>Waktu</th><th className={thClass}>Pengguna</th>
              <th className={thClass}>Aksi</th><th className={thClass}>Entitas</th>
              <th className={thClass}>Detail</th>
            </tr></thead>
            <tbody>
              {daftar.length === 0 ? (
                <EmptyRow colSpan={5} text="Belum ada catatan audit." />
              ) : daftar.map((a) => (
                <tr key={a.id}>
                  <td className={`${tdClass} whitespace-nowrap`}>{waktu.format(a.createdAt)}</td>
                  <td className={tdClass}>
                    {a.user ? a.user.nama : "—"}
                    {a.user ? <span className="block text-xs text-slate-500">{a.user.email}</span> : null}
                  </td>
                  <td className={tdClass}>{a.aksi}</td>
                  <td className={tdClass}>{a.entitas}</td>
                  <td className={tdClass}>{detailRingkas(a.detail)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
