import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import {
  tambahMateri,
  tambahTugas,
  tambahPengumumanKelas,
  kumpulkanTugas,
  nilaiTugas,
} from "@/app/actions/cbt-lms";
import { siswaIdsPortal } from "@/lib/cbt-lms-server";
import { ambilGuruScope, scopeBolehPasangan } from "@/lib/guru-scope";
import { GuruScopeNotice } from "@/components/guru-scope-notice";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  SuccessBanner,
} from "@/components/ui";

export default async function LmsDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole([
    "ADMIN_MADRASAH",
    "KEPALA_MADRASAH",
    "GURU",
    "SISWA",
    "WALI_MURID",
  ]);
  await requireFitur(session.madrasahId, "LMS_KELAS_ONLINE");
  const { id } = await params;
  const { error, sukses } = await searchParams;
  const scope = await ambilGuruScope(session);
  const kelas = await prisma.kelasOnline.findFirst({
    where: { id, madrasahId: session.madrasahId },
    include: {
      mataPelajaran: true,
      rombel: true,
      materi: { orderBy: { createdAt: "desc" } },
      tugas: { include: { pengumpulan: true }, orderBy: { tenggatAt: "asc" } },
      pengumuman: { orderBy: { createdAt: "desc" } },
    },
  });
  const staf = ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU"].includes(session.role);
  const penulis = ["ADMIN_MADRASAH", "GURU"].includes(session.role);

  if (!kelas || (staf && !scopeBolehPasangan(scope, kelas.rombelId, kelas.mataPelajaranId))) {
    return (
      <>
        <PageTitle title="LMS / Kelas Online" />
        <GuruScopeNotice scope={scope} />
        <Card>
          <p className="py-6 text-center text-sm text-slate-500">
            Kelas tidak ditemukan
            {scope.terbatas ? " atau bukan kelas/mata pelajaran ampuanmu" : ""}.
          </p>
        </Card>
      </>
    );
  }

  const siswaIds = staf ? [] : await siswaIdsPortal(session);
  // Siswa/wali hanya membuka kelas rombelnya sendiri.
  if (!staf) {
    const peserta =
      siswaIds.length > 0 &&
      Boolean(
        await prisma.penempatanSiswa.findFirst({
          where: {
            madrasahId: session.madrasahId,
            siswaId: { in: siswaIds },
            rombelId: kelas.rombelId,
          },
          select: { id: true },
        }),
      );
    if (!peserta) {
      return (
        <>
          <PageTitle title="LMS / Kelas Online" />
          <Card>
            <p className="py-6 text-center text-sm text-slate-500">
              Kelas tidak ditemukan atau bukan untuk rombelmu.
            </p>
          </Card>
        </>
      );
    }
  }

  const pengumpulanIds = kelas.tugas.flatMap((t) =>
    t.pengumpulan.map((p) => p.siswaId),
  );
  const siswaMap = new Map(
    staf && pengumpulanIds.length
      ? (
          await prisma.siswa.findMany({
            where: { madrasahId: session.madrasahId, id: { in: pengumpulanIds } },
            select: { id: true, nama: true },
          })
        ).map((s) => [s.id, s.nama])
      : [],
  );

  return (
    <>
      <PageTitle
        title={kelas.judul}
        description={`${kelas.mataPelajaran.nama} · Rombel ${kelas.rombel.nama}`}
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <GuruScopeNotice scope={scope} />
      <div className="grid gap-4">
        {kelas.pengumuman.map((p) => (
          <Card key={p.id}>
            <h2 className="font-bold">📣 {p.judul}</h2>
            <p>{p.isi}</p>
          </Card>
        ))}
        <Card>
          <h2 className="mb-3 font-bold">Materi</h2>
          {kelas.materi.map((m) => (
            <div key={m.id} className="border-b py-3">
              <h3 className="font-semibold">{m.judul}</h3>
              <p className="whitespace-pre-wrap">{m.isi}</p>
              {m.tautan ? (
                <a
                  className="text-blue-700 underline"
                  href={m.tautan}
                  target="_blank"
                  rel="noreferrer"
                >
                  Buka tautan materi
                </a>
              ) : null}
              {m.berkasId ? (
                <p>
                  <a className="text-blue-700 underline" href={`/api/berkas/${m.berkasId}`}>
                    Unduh berkas materi
                  </a>
                </p>
              ) : null}
            </div>
          ))}
          {!kelas.materi.length ? <p>Belum ada materi.</p> : null}
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Tugas</h2>
          {kelas.tugas.map((t) => {
            const milikSaya = t.pengumpulan.filter((p) => siswaIds.includes(p.siswaId));
            const menunggu = t.pengumpulan.filter((p) => p.nilai === null).length;
            return (
              <div key={t.id} className="border-b py-4">
                <h3 className="font-semibold">{t.judul}</h3>
                <p>{t.deskripsi}</p>
                <p className="text-sm text-slate-600">
                  Tenggat {t.tenggatAt.toLocaleString("id-ID")} · Maks {t.poinMaks} poin
                  {staf && menunggu > 0 ? ` · ${menunggu} menunggu nilai` : ""}
                </p>
                {milikSaya.map((p) => (
                  <p key={p.id} className="text-sm">
                    Pengumpulan: {p.isi ?? p.tautan ?? "berkas"} · Nilai:{" "}
                    {p.nilai ?? "belum dinilai"}
                    {p.feedback ? ` · Feedback: ${p.feedback}` : ""}
                  </p>
                ))}
                {session.role === "SISWA" ? (
                  <form
                    action={kumpulkanTugas}
                    encType="multipart/form-data"
                    className="mt-3 space-y-2"
                  >
                    <input type="hidden" name="kelasId" value={kelas.id} />
                    <input type="hidden" name="tugasId" value={t.id} />
                    <Field label="Jawaban teks">
                      <textarea name="isi" className={inputClass} />
                    </Field>
                    <Field label="Tautan jawaban">
                      <input name="tautan" type="url" className={inputClass} />
                    </Field>
                    <Field label="Berkas jawaban (PDF/gambar maks 2 MiB)">
                      <input
                        name="berkas"
                        type="file"
                        accept="application/pdf,image/jpeg,image/png,image/webp"
                        className={inputClass}
                      />
                    </Field>
                    <button className={buttonClass}>Kumpulkan Tugas</button>
                  </form>
                ) : null}
                {staf
                  ? t.pengumpulan.map((p) =>
                      penulis ? (
                        <form
                          key={p.id}
                          action={nilaiTugas}
                          className="mt-3 flex flex-wrap items-end gap-2"
                        >
                          <input type="hidden" name="kelasId" value={kelas.id} />
                          <input type="hidden" name="pengumpulanId" value={p.id} />
                          <div className="min-w-64 flex-1 text-sm">
                            <strong>{siswaMap.get(p.siswaId) ?? p.siswaId}</strong>:{" "}
                            {p.isi ?? p.tautan ?? "berkas"}
                            {p.berkasId ? (
                              <>
                                {" "}
                                ·{" "}
                                <a className="underline" href={`/api/berkas/${p.berkasId}`}>
                                  berkas
                                </a>
                              </>
                            ) : null}
                            {p.nilai === null ? (
                              <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
                                Menunggu nilai
                              </span>
                            ) : null}
                          </div>
                          <input
                            name="nilai"
                            type="number"
                            step="0.5"
                            min={0}
                            max={t.poinMaks}
                            defaultValue={p.nilai ?? 0}
                            aria-label="Nilai tugas"
                            className={inputClass}
                          />
                          <input
                            name="feedback"
                            placeholder="Feedback"
                            defaultValue={p.feedback ?? ""}
                            className={inputClass}
                          />
                          <button className={buttonClass}>Nilai</button>
                        </form>
                      ) : (
                        <p key={p.id} className="mt-2 text-sm">
                          <strong>{siswaMap.get(p.siswaId) ?? p.siswaId}</strong>:{" "}
                          {p.isi ?? p.tautan ?? "berkas"} · Nilai:{" "}
                          {p.nilai ?? "menunggu dinilai guru"}
                          {p.feedback ? ` · Feedback: ${p.feedback}` : ""}
                        </p>
                      ),
                    )
                  : null}
              </div>
            );
          })}
          {!kelas.tugas.length ? <p>Belum ada tugas.</p> : null}
        </Card>
      </div>

      {penulis ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <Card>
            <h2 className="mb-3 font-bold">Tambah Materi</h2>
            <form action={tambahMateri} encType="multipart/form-data" className="space-y-3">
              <input type="hidden" name="kelasId" value={kelas.id} />
              <Field label="Judul">
                <input name="judul" required className={inputClass} />
              </Field>
              <Field label="Isi materi">
                <textarea name="isi" required className={inputClass} />
              </Field>
              <Field label="Tautan">
                <input name="tautan" type="url" className={inputClass} />
              </Field>
              <Field label="Berkas (PDF/gambar)">
                <input
                  name="berkas"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className={inputClass}
                />
              </Field>
              <button className={buttonClass}>Tambah Materi</button>
            </form>
          </Card>
          <Card>
            <h2 className="mb-3 font-bold">Tambah Tugas / Kuis</h2>
            <form action={tambahTugas} className="space-y-3">
              <input type="hidden" name="kelasId" value={kelas.id} />
              <Field label="Judul">
                <input name="judul" required className={inputClass} />
              </Field>
              <Field label="Deskripsi">
                <textarea name="deskripsi" required className={inputClass} />
              </Field>
              <Field label="Tenggat">
                <input name="tenggatAt" type="datetime-local" required className={inputClass} />
              </Field>
              <Field label="Poin Maks">
                <input name="poinMaks" type="number" defaultValue={100} className={inputClass} />
              </Field>
              <button className={buttonClass}>Tambah Tugas</button>
            </form>
          </Card>
          <Card>
            <h2 className="mb-3 font-bold">Pengumuman Kelas</h2>
            <form action={tambahPengumumanKelas} className="space-y-3">
              <input type="hidden" name="kelasId" value={kelas.id} />
              <Field label="Judul">
                <input name="judul" required className={inputClass} />
              </Field>
              <Field label="Isi">
                <textarea name="isi" required className={inputClass} />
              </Field>
              <button className={buttonClass}>Umumkan</button>
            </form>
          </Card>
        </div>
      ) : null}
    </>
  );
}
