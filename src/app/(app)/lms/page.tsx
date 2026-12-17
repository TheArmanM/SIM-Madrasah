import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { buatKelasOnline } from "@/app/actions/cbt-lms";
import { siswaIdsPortal, rombelIdsSiswa } from "@/lib/cbt-lms-server";
import { buttonClass, Card, ErrorBanner, Field, inputClass, PageTitle, SuccessBanner } from "@/components/ui";

export default async function LmsPage({ searchParams }: { searchParams: Promise<{ error?: string; sukses?: string }> }) {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU", "SISWA", "WALI_MURID"]);
  await requireFitur(session.madrasahId, "LMS_KELAS_ONLINE");
  const { error, sukses } = await searchParams;
  const staf = ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU"].includes(session.role);
  const rombelIds = staf ? [] : await rombelIdsSiswa(await siswaIdsPortal(session));
  const [kelas, mapel, rombel] = await Promise.all([
    prisma.kelasOnline.findMany({ where: { madrasahId: session.madrasahId, ...(staf ? {} : { rombelId: { in: rombelIds } }) }, include: { mataPelajaran: true, rombel: true, _count: { select: { materi: true, tugas: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.mataPelajaran.findMany({ where: { madrasahId: session.madrasahId, deletedAt: null } }),
    prisma.rombel.findMany({ where: { madrasahId: session.madrasahId, deletedAt: null } }),
  ]);
  return (<>
    <PageTitle title="LMS / Kelas Online" description="Materi, tugas, pengumpulan, penilaian, dan pengumuman kelas per mata pelajaran dan rombel." />
    <ErrorBanner message={error} /><SuccessBanner message={sukses} />
    <div className="grid gap-4">{kelas.map((k) => <Card key={k.id}><div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-bold">{k.judul}</h2><p className="text-sm text-slate-600">{k.mataPelajaran.nama} · Rombel {k.rombel.nama} · {k._count.materi} materi · {k._count.tugas} tugas</p><p className="text-sm">{k.deskripsi}</p></div><Link className={buttonClass} href={`/lms/${k.id}`}>Buka Kelas</Link></div></Card>)}
    {!kelas.length ? <Card>Belum ada kelas online.</Card> : null}</div>
    {["ADMIN_MADRASAH", "GURU"].includes(session.role) ? <Card><h2 className="mb-3 mt-6 font-bold">Buat Kelas Online</h2><form action={buatKelasOnline} className="space-y-3">
      <Field label="Judul"><input name="judul" required className={inputClass} /></Field>
      <Field label="Mata Pelajaran"><select name="mataPelajaranId" className={inputClass}>{mapel.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}</select></Field>
      <Field label="Rombel"><select name="rombelId" className={inputClass}>{rombel.map((r) => <option key={r.id} value={r.id}>{r.nama}</option>)}</select></Field>
      <Field label="Deskripsi"><textarea name="deskripsi" className={inputClass} /></Field>
      <button className={buttonClass}>Buat Kelas</button></form></Card> : null}
  </>);
}
