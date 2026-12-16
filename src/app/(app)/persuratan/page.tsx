import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur, tenantPunyaFitur } from "@/lib/fitur";
import Link from "next/link";
import { FormUnggahBerkas } from "@/components/berkas-ui";
import { formatTanggal, tanggalHariIni } from "@/lib/kegiatan";
import {
  JENIS_SURAT_LABEL, JENIS_SURAT_LIST, ROLE_LIHAT_FASILITAS,
  ROLE_TULIS_INVENTARIS_SURAT, SIFAT_LABEL, SIFAT_LIST,
} from "@/lib/fasilitas";
import { catatSurat } from "@/app/actions/fasilitas";
import {
  buttonClass, Card, EmptyRow, ErrorBanner, Field, inputClass,
  PageTitle, SuccessBanner, tableClass, tdClass, thClass,
} from "@/components/ui";

export default async function PersuratanPage({
  searchParams,
}: {
  searchParams: Promise<{ jenis?: string; q?: string; error?: string; sukses?: string }>;
}) {
  const session = await requireRole(ROLE_LIHAT_FASILITAS);
  await requireFitur(session.madrasahId, "PERSURATAN");
  const madrasahId = session.madrasahId;
  const { jenis, q, error, sukses } = await searchParams;
  const bolehTulis = ROLE_TULIS_INVENTARIS_SURAT.includes(session.role);
  const jenisFilter = JENIS_SURAT_LIST.includes(jenis as never) ? jenis : undefined;

  const hariIni = tanggalHariIni();
  const awalBulan = new Date(`${hariIni.slice(0, 7)}-01T00:00:00Z`);
  const awalBulanDepan = new Date(awalBulan);
  awalBulanDepan.setUTCMonth(awalBulanDepan.getUTCMonth() + 1);

  const uploadAktif = await tenantPunyaFitur(madrasahId, "UPLOAD_BERKAS");
  const [suratList, masukBulanIni, keluarBulanIni] = await Promise.all([
    prisma.surat.findMany({
      where: {
        madrasahId,
        ...(jenisFilter ? { jenis: jenisFilter as "MASUK" | "KELUAR" } : {}),
        ...(q ? { OR: [
          { perihal: { contains: q, mode: "insensitive" } },
          { nomorSurat: { contains: q, mode: "insensitive" } },
          { pengirim: { contains: q, mode: "insensitive" } },
          { tujuan: { contains: q, mode: "insensitive" } },
        ] } : {}),
      },
      include: {
        dicatatOleh: { select: { nama: true } },
        _count: { select: { berkas: { where: { deletedAt: null } } } },
      },
      orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
      take: 200,
    }),
    prisma.surat.count({
      where: { madrasahId, jenis: "MASUK", tanggal: { gte: awalBulan, lt: awalBulanDepan } },
    }),
    prisma.surat.count({
      where: { madrasahId, jenis: "KELUAR", tanggal: { gte: awalBulan, lt: awalBulanDepan } },
    }),
  ]);

  return (
    <div>
      <PageTitle title="Persuratan" description="Agenda surat masuk dan surat keluar madrasah." />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4">
        <Card>
          <p className="text-sm text-slate-500">Surat Masuk Bulan Ini</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950 tabular-nums">{masukBulanIni}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Surat Keluar Bulan Ini</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950 tabular-nums">{keluarBulanIni}</p>
        </Card>
      </div>
      <Card>
        <form method="get" className="mb-4 flex flex-wrap gap-2">
          <select name="jenis" defaultValue={jenisFilter ?? ""} className={`${inputClass} w-auto`} aria-label="Filter jenis surat">
            <option value="">Semua jenis</option>
            {JENIS_SURAT_LIST.map((j) => <option key={j} value={j}>{JENIS_SURAT_LABEL[j]}</option>)}
          </select>
          <input name="q" defaultValue={q ?? ""} placeholder="Cari perihal, nomor, pengirim/tujuan..." className={`${inputClass} flex-1`} />
          <button type="submit" className={buttonClass}>Cari</button>
        </form>
        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
            <thead><tr>
              <th className={thClass}>Tanggal</th><th className={thClass}>Jenis</th>
              <th className={thClass}>Nomor Surat</th><th className={thClass}>Perihal</th>
              <th className={thClass}>Pengirim/Tujuan</th><th className={thClass}>Sifat</th>
              <th className={thClass}>Dicatat Oleh</th>
              {uploadAktif ? <th className={thClass}>Arsip</th> : null}
            </tr></thead>
            <tbody>
              {suratList.length === 0 ? (
                <EmptyRow colSpan={uploadAktif ? 8 : 7} text="Belum ada surat tercatat." />
              ) : suratList.map((s) => (
                <tr key={s.id}>
                  <td className={tdClass}>{formatTanggal(s.tanggal)}</td>
                  <td className={tdClass}>{JENIS_SURAT_LABEL[s.jenis]}</td>
                  <td className={tdClass}>{s.nomorSurat}</td>
                  <td className={tdClass}>
                    <span className="font-medium">{s.perihal}</span>
                    {s.ringkasan ? <span className="block text-xs text-slate-500">{s.ringkasan}</span> : null}
                  </td>
                  <td className={tdClass}>{s.jenis === "MASUK" ? (s.pengirim ?? "-") : (s.tujuan ?? "-")}</td>
                  <td className={tdClass}>{SIFAT_LABEL[s.sifat]}</td>
                  <td className={tdClass}>{s.dicatatOleh.nama}</td>
                  {uploadAktif ? (
                    <td className={tdClass}>
                      {s._count.berkas > 0 ? (
                        <Link
                          href="/berkas?kategori=ARSIP_SURAT"
                          className="font-semibold text-emerald-800 underline"
                        >
                          {s._count.berkas} berkas
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {bolehTulis && uploadAktif && suratList.length > 0 ? (
        <div className="mt-6">
          <Card>
            <h2 className="mb-1 font-semibold text-emerald-950">Arsip Surat</h2>
            <p className="mb-4 text-sm text-slate-600">
              Unggah scan surat (JPEG/PNG/WebP/PDF) dan tautkan ke agenda
              suratnya. Arsip privat, dapat dibuka dari menu Berkas & Foto.
            </p>
            <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
              <Field label="Surat">
                <select
                  name="suratId"
                  form="form-arsip-surat"
                  required
                  className={inputClass}
                  defaultValue=""
                >
                  <option value="">— Pilih surat —</option>
                  {suratList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nomorSurat} · {s.perihal}
                    </option>
                  ))}
                </select>
              </Field>
              <div>
                <FormUnggahBerkas
                  kategori="ARSIP_SURAT"
                  kembaliKe="/persuratan"
                  labelTombol="Unggah Arsip Surat"
                  formId="form-arsip-surat"
                />
              </div>
            </div>
          </Card>
        </div>
      ) : null}
      {bolehTulis ? (
        <div className="mt-6">
          <Card>
            <h2 className="mb-4 font-semibold text-emerald-950">Catat Surat</h2>
            <form action={catatSurat} className="grid gap-4 md:grid-cols-3">
              <Field label="Jenis">
                <select name="jenis" className={inputClass} defaultValue="MASUK">
                  {JENIS_SURAT_LIST.map((j) => <option key={j} value={j}>{JENIS_SURAT_LABEL[j]}</option>)}
                </select>
              </Field>
              <Field label="Nomor Surat (keluar: kosongkan untuk otomatis)">
                <input name="nomorSurat" className={inputClass} />
              </Field>
              <Field label="Tanggal">
                <input name="tanggal" type="date" required defaultValue={hariIni} className={inputClass} />
              </Field>
              <Field label="Perihal"><input name="perihal" required className={inputClass} /></Field>
              <Field label="Pengirim (surat masuk)"><input name="pengirim" className={inputClass} /></Field>
              <Field label="Tujuan (surat keluar)"><input name="tujuan" className={inputClass} /></Field>
              <Field label="Sifat">
                <select name="sifat" className={inputClass} defaultValue="BIASA">
                  {SIFAT_LIST.map((s) => <option key={s} value={s}>{SIFAT_LABEL[s]}</option>)}
                </select>
              </Field>
              <Field label="Ringkasan"><input name="ringkasan" className={inputClass} /></Field>
              <div className="flex items-end"><button type="submit" className={buttonClass}>Catat Surat</button></div>
            </form>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
