import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { simpanJawaban, nilaiEsai } from "@/app/actions/cbt-lms";
import { acakDeterministik, batasPengerjaan } from "@/lib/cbt-lms";
import { siswaIdsPortal } from "@/lib/cbt-lms-server";
import { buttonClass, Card, ErrorBanner, inputClass, PageTitle, SuccessBanner } from "@/components/ui";

export default async function CbtDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; sukses?: string }> }) {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU", "SISWA", "WALI_MURID"]);
  await requireFitur(session.madrasahId, "CBT_UJIAN_ONLINE");
  const { id } = await params; const { error, sukses } = await searchParams;
  const ujian = await prisma.ujian.findFirst({ where: { id, madrasahId: session.madrasahId }, include: { mataPelajaran: true, rombel: true, soal: { include: { bankSoal: true }, orderBy: { urutan: "asc" } } } });
  if (!ujian) return <Card>Ujian tidak ditemukan.</Card>;
  const staf = ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU"].includes(session.role);
  const siswaIds = staf ? [] : await siswaIdsPortal(session);
  const pengerjaanSaya = siswaIds.length ? await prisma.pengerjaanUjian.findFirst({ where: { ujianId: id, siswaId: { in: siswaIds } }, include: { jawaban: true } }) : null;
  const rekap = staf ? await prisma.pengerjaanUjian.findMany({ where: { ujianId: id }, include: { jawaban: { include: { bankSoal: true } } }, orderBy: { mulaiAt: "asc" } }) : [];
  const siswaMap = new Map((await prisma.siswa.findMany({ where: { id: { in: rekap.map((r) => r.siswaId) } }, select: { id: true, nama: true } })).map((s) => [s.id, s.nama]));
  const soalTampil = ujian.acakSoal && pengerjaanSaya ? acakDeterministik(ujian.soal, pengerjaanSaya.id) : ujian.soal;
  return (<>
    <PageTitle title={ujian.judul} description={`${ujian.mataPelajaran.nama} · Rombel ${ujian.rombel.nama} · ${ujian.durasiMenit} menit`} />
    <ErrorBanner message={error} /><SuccessBanner message={sukses} />
    {session.role === "SISWA" && pengerjaanSaya ? (
      pengerjaanSaya.status === "SELESAI" ? <Card><p className="font-bold">Ujian selesai. Nilai sementara/akhir: {pengerjaanSaya.totalNilai ?? 0}</p><p className="text-sm text-slate-600">Esai dapat menambah nilai setelah dinilai guru.</p></Card> : (
      <Card><p className="mb-4 text-sm font-semibold">Batas waktu: {batasPengerjaan(pengerjaanSaya.mulaiAt, ujian.durasiMenit, ujian.selesaiAt).toLocaleString("id-ID")} · Jawaban tersimpan di server setiap klik Simpan (autosave dasar).</p>
      <form action={simpanJawaban} className="space-y-5"><input type="hidden" name="ujianId" value={ujian.id} />
        {soalTampil.map((s, i) => { const j = pengerjaanSaya.jawaban.find((x) => x.bankSoalId === s.bankSoalId); const opsi = Array.isArray(s.bankSoal.opsi) ? (s.bankSoal.opsi as string[]) : []; const opsiTampil = ujian.acakOpsi ? acakDeterministik(opsi, pengerjaanSaya.id + s.bankSoalId) : opsi; return (
          <fieldset key={s.bankSoalId} className="rounded-xl border p-4"><legend className="px-1 font-semibold">Soal {i + 1} ({s.poin} poin)</legend><p className="mb-3">{s.bankSoal.pertanyaan}</p>
          {s.bankSoal.jenis === "PILIHAN_GANDA" ? opsiTampil.map((o) => <label key={o} className="mb-2 flex gap-2"><input type="radio" name={`jawaban_${s.bankSoalId}`} value={o} defaultChecked={j?.jawaban === o} />{o}</label>) : <textarea name={`jawaban_${s.bankSoalId}`} defaultValue={j?.jawaban ?? ""} className={inputClass} rows={4} />}
          </fieldset>); })}
        <div className="flex gap-2"><button name="aksi" value="simpan" className={buttonClass}>Simpan Jawaban</button><button name="aksi" value="submit" className={buttonClass}>Kumpulkan Ujian</button></div>
      </form></Card>)
    ) : null}
    {session.role === "WALI_MURID" ? <Card>{pengerjaanSaya ? `Hasil anak: ${pengerjaanSaya.status}${pengerjaanSaya.totalNilai !== null ? ` · Nilai ${pengerjaanSaya.totalNilai}` : ""}` : "Anak belum mengerjakan ujian ini."}</Card> : null}
    {staf ? <Card><h2 className="mb-3 font-bold">Rekap Hasil Rombel {ujian.rombel.nama}</h2>
      {!rekap.length ? <p>Belum ada pengerjaan.</p> : rekap.map((r) => <div key={r.id} className="border-b py-3"><p className="font-semibold">{siswaMap.get(r.siswaId) ?? r.siswaId} · {r.status} · Nilai {r.totalNilai ?? "-"}</p>
        {r.jawaban.filter((j) => j.bankSoal.jenis === "ESAI").map((j) => <form key={j.id} action={nilaiEsai} className="mt-2 flex flex-wrap items-end gap-2"><input type="hidden" name="ujianId" value={ujian.id} /><input type="hidden" name="jawabanId" value={j.id} /><div className="min-w-64 flex-1 text-sm"><strong>Esai:</strong> {j.bankSoal.pertanyaan}<br /><em>{j.jawaban || "(kosong)"}</em></div><input name="nilai" type="number" step="0.5" defaultValue={j.nilai ?? 0} className={inputClass} /><button className={buttonClass}>Nilai Esai</button></form>)}
      </div>)}
    </Card> : null}
  </>);
}
