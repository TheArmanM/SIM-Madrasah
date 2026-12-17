import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { buatBankSoal, buatUjian, mulaiUjian } from "@/app/actions/cbt-lms";
import { siswaIdsPortal, rombelIdsSiswa } from "@/lib/cbt-lms-server";
import {
  ambilGuruScope,
  whereMapelScope,
  wherePasanganScope,
} from "@/lib/guru-scope";
import { GuruScopeNotice, OpsiPasanganAmpuan } from "@/components/guru-scope-notice";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  SuccessBanner,
} from "@/components/ui";

export default async function CbtPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "GURU",
    "SISWA",
    "WALI_MURID",
  ]);
  await requireFitur(session.madrasahId, "CBT_UJIAN_ONLINE");
  const { error, sukses } = await searchParams;
  const staf = ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU"].includes(session.role);
  const penulis = ["ADMIN_MADRASAH", "GURU"].includes(session.role);
  // Guru hanya bank soal mapel ampuan dan ujian pasangan rombel+mapel ampuan.
  const scope = await ambilGuruScope(session);
  const siswaIds = staf ? [] : await siswaIdsPortal(session);
  const rombelIds = staf ? [] : await rombelIdsSiswa(siswaIds);
  const [ujian, bankSoal, mapel, rombel, pengerjaan] = await Promise.all([
    prisma.ujian.findMany({
      where: {
        madrasahId: session.madrasahId,
        ...(staf
          ? wherePasanganScope(scope)
          : { status: "TERBIT", rombelId: { in: rombelIds } }),
      },
      include: {
        mataPelajaran: true,
        rombel: true,
        _count: { select: { soal: true, pengerjaan: true } },
      },
      orderBy: { mulaiAt: "desc" },
    }),
    penulis
      ? prisma.bankSoal.findMany({
          where: { madrasahId: session.madrasahId, ...whereMapelScope(scope) },
          include: { mataPelajaran: true },
          orderBy: { createdAt: "desc" },
        })
      : [],
    prisma.mataPelajaran.findMany({
      where: {
        madrasahId: session.madrasahId,
        deletedAt: null,
        ...(scope.terbatas ? { id: { in: scope.mapelIds } } : {}),
      },
      orderBy: { nama: "asc" },
    }),
    prisma.rombel.findMany({
      where: {
        madrasahId: session.madrasahId,
        deletedAt: null,
        ...(scope.terbatas ? { id: { in: scope.rombelAmpuanIds } } : {}),
      },
      orderBy: { nama: "asc" },
    }),
    siswaIds.length
      ? prisma.pengerjaanUjian.findMany({
          where: { siswaId: { in: siswaIds } },
          select: { ujianId: true, status: true, totalNilai: true },
        })
      : [],
  ]);

  return (
    <>
      <PageTitle
        title="CBT / Ujian Online"
        description={
          staf
            ? scope.terbatas
              ? "Bank soal, ujian, dan rekap hanya untuk mata pelajaran dan rombel ampuanmu pada tahun ajaran/semester aktif."
              : "Bank soal, ujian terjadwal, dan rekap hasil. Admin mengatur jadwal/peserta/token, Guru membuat soal dan menilai esai, Kepala memantau rekap."
            : "Ujian online untuk rombelmu. Token ujian diberikan oleh guru pengawas saat ujian dimulai; jawaban tersimpan otomatis di server."
        }
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <GuruScopeNotice scope={scope} />
      <div className="grid gap-4">
        {ujian.map((u) => {
          const p = pengerjaan.find((x) => x.ujianId === u.id);
          return (
            <Card key={u.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold">{u.judul}</h2>
                  <p className="text-sm text-slate-600">
                    {u.mataPelajaran.nama} · Rombel {u.rombel.nama} · {u._count.soal}{" "}
                    soal · {u.durasiMenit} menit · {u.status}
                    {staf ? ` · ${u._count.pengerjaan} pengerjaan` : ""}
                  </p>
                  <p className="text-sm text-slate-600">
                    {u.mulaiAt.toLocaleString("id-ID")} —{" "}
                    {u.selesaiAt.toLocaleString("id-ID")}
                    {p
                      ? ` · Status: ${p.status}${p.totalNilai !== null ? ` · Nilai ${p.totalNilai}` : ""}`
                      : ""}
                  </p>
                  {session.role === "SISWA" && !p ? (
                    <p className="mt-1 text-sm text-slate-600">
                      {u.token
                        ? "Ujian ini memakai token. Minta token ke guru pengawas di ruang ujian, lalu masukkan persis seperti yang diberikan. Jangan bagikan token ke teman."
                        : "Ujian ini tanpa token; kamu bisa langsung mulai pada jadwalnya."}
                    </p>
                  ) : null}
                </div>
                {staf || p ? (
                  <Link className={buttonClass} href={`/cbt/${u.id}`}>
                    {staf ? "Lihat Rekap & Preview" : "Buka Ujian"}
                  </Link>
                ) : session.role === "SISWA" ? (
                  <form action={mulaiUjian} className="flex flex-wrap gap-2">
                    <input type="hidden" name="ujianId" value={u.id} />
                    {u.token ? (
                      <input
                        name="token"
                        required
                        placeholder="Token dari guru"
                        aria-label="Token ujian dari guru pengawas"
                        className={inputClass}
                      />
                    ) : null}
                    <button className={buttonClass}>Mulai Ujian</button>
                  </form>
                ) : null}
              </div>
            </Card>
          );
        })}
        {!ujian.length ? (
          <Card>
            {scope.terbatas
              ? "Belum ada ujian untuk kelas/mata pelajaran ampuanmu."
              : "Belum ada ujian."}
          </Card>
        ) : null}
      </div>

      {penulis ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 font-bold">Tambah Bank Soal</h2>
            <form action={buatBankSoal} className="space-y-3">
              <Field label="Mata Pelajaran">
                <select name="mataPelajaranId" required className={inputClass}>
                  {mapel.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Jenis">
                <select name="jenis" className={inputClass}>
                  <option value="PILIHAN_GANDA">Pilihan Ganda</option>
                  <option value="ESAI">Esai Singkat</option>
                </select>
              </Field>
              <Field label="Kategori">
                <input name="kategori" className={inputClass} placeholder="Bilangan" />
              </Field>
              <Field label="Tingkat Kesulitan">
                <select name="tingkatKesulitan" className={inputClass}>
                  <option>MUDAH</option>
                  <option>SEDANG</option>
                  <option>SULIT</option>
                </select>
              </Field>
              <Field label="Pertanyaan">
                <textarea name="pertanyaan" required className={inputClass} />
              </Field>
              {["A", "B", "C", "D"].map((x) => (
                <Field key={x} label={`Opsi ${x}`}>
                  <input name={`opsi${x}`} className={inputClass} />
                </Field>
              ))}
              <Field label="Jawaban Benar (sama persis dengan opsi)">
                <input name="jawabanBenar" className={inputClass} />
              </Field>
              <Field label="Poin">
                <input name="poin" type="number" defaultValue={10} className={inputClass} />
              </Field>
              <button className={buttonClass}>Simpan Soal</button>
            </form>
          </Card>

          <Card>
            <h2 className="mb-3 font-bold">Buat Ujian dari Bank Soal</h2>
            <form action={buatUjian} className="space-y-3">
              <Field label="Judul">
                <input name="judul" required className={inputClass} />
              </Field>
              {scope.terbatas ? (
                <Field label="Kelas & Mata Pelajaran Ampuan">
                  <select name="pasangan" required className={inputClass} defaultValue="">
                    <OpsiPasanganAmpuan scope={scope} />
                  </select>
                </Field>
              ) : (
                <>
                  <Field label="Mata Pelajaran">
                    <select name="mataPelajaranId" required className={inputClass}>
                      {mapel.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nama}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Peserta Rombel">
                    <select name="rombelId" required className={inputClass}>
                      {rombel.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nama}
                        </option>
                      ))}
                    </select>
                  </Field>
                </>
              )}
              <Field label="Mulai">
                <input name="mulaiAt" type="datetime-local" required className={inputClass} />
              </Field>
              <Field label="Selesai">
                <input name="selesaiAt" type="datetime-local" required className={inputClass} />
              </Field>
              <Field label="Durasi (menit)">
                <input name="durasiMenit" type="number" defaultValue={60} className={inputClass} />
              </Field>
              <Field label="Token (opsional, dibagikan guru ke peserta saat ujian)">
                <input name="token" className={inputClass} />
              </Field>
              <label className="flex gap-2 text-sm">
                <input type="checkbox" name="acakSoal" defaultChecked /> Acak soal
              </label>
              <label className="flex gap-2 text-sm">
                <input type="checkbox" name="acakOpsi" defaultChecked /> Acak opsi
              </label>
              <Field label="Status">
                <select name="status" className={inputClass}>
                  <option value="DRAF">Draf</option>
                  <option value="TERBIT">Terbit</option>
                </select>
              </Field>
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">
                  Pilih Soal
                  {scope.terbatas
                    ? " (harus dari mata pelajaran ujian yang dipilih)"
                    : ""}
                </legend>
                <div className="space-y-2">
                  {bankSoal.map((s) => (
                    <label key={s.id} className="flex gap-2 text-sm">
                      <input type="checkbox" name="soalIds" value={s.id} />
                      <span>
                        [{s.mataPelajaran.nama} · {s.jenis} · {s.kategori} ·{" "}
                        {s.tingkatKesulitan}] {s.pertanyaan}
                      </span>
                    </label>
                  ))}
                  {!bankSoal.length ? (
                    <p className="text-sm text-slate-500">
                      Bank soal masih kosong. Tambahkan soal terlebih dahulu.
                    </p>
                  ) : null}
                </div>
              </fieldset>
              <button className={buttonClass}>Buat Ujian</button>
            </form>
          </Card>
        </div>
      ) : null}
    </>
  );
}
