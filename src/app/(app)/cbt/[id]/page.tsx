import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { mulaiUjian, nilaiEsai } from "@/app/actions/cbt-lms";
import { acakDeterministik, batasPengerjaan } from "@/lib/cbt-lms";
import { siswaIdsPortal } from "@/lib/cbt-lms-server";
import { ambilGuruScope, scopeBolehPasangan } from "@/lib/guru-scope";
import { GuruScopeNotice } from "@/components/guru-scope-notice";
import { CbtPengerjaan } from "@/components/cbt-pengerjaan";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  SuccessBanner,
} from "@/components/ui";

export default async function CbtDetail({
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
  await requireFitur(session.madrasahId, "CBT_UJIAN_ONLINE");
  const { id } = await params;
  const { error, sukses } = await searchParams;
  const scope = await ambilGuruScope(session);
  const ujian = await prisma.ujian.findFirst({
    where: { id, madrasahId: session.madrasahId },
    include: {
      mataPelajaran: true,
      rombel: true,
      soal: { include: { bankSoal: true }, orderBy: { urutan: "asc" } },
    },
  });
  const staf = ["ADMIN_MADRASAH", "KEPALA_MADRASAH", "GURU"].includes(session.role);
  const penulis = ["ADMIN_MADRASAH", "GURU"].includes(session.role);

  // Guru di luar pasangan ampuan tidak melihat judul/soal/rekap ujian ini.
  if (!ujian || (staf && !scopeBolehPasangan(scope, ujian.rombelId, ujian.mataPelajaranId))) {
    return (
      <>
        <PageTitle title="CBT / Ujian Online" />
        <GuruScopeNotice scope={scope} />
        <Card>
          <p className="py-6 text-center text-sm text-slate-500">
            Ujian tidak ditemukan
            {scope.terbatas ? " atau bukan kelas/mata pelajaran ampuanmu" : ""}.
          </p>
        </Card>
      </>
    );
  }

  const siswaIds = staf ? [] : await siswaIdsPortal(session);
  const pengerjaanSaya = siswaIds.length
    ? await prisma.pengerjaanUjian.findFirst({
        where: { ujianId: id, siswaId: { in: siswaIds } },
        include: { jawaban: true },
      })
    : null;
  // Siswa/wali hanya membuka ujian rombelnya sendiri.
  const peserta = staf
    ? true
    : Boolean(pengerjaanSaya) ||
      (siswaIds.length > 0 &&
        Boolean(
          await prisma.penempatanSiswa.findFirst({
            where: {
              madrasahId: session.madrasahId,
              siswaId: { in: siswaIds },
              rombelId: ujian.rombelId,
            },
            select: { id: true },
          }),
        ));
  if (!peserta) {
    return (
      <>
        <PageTitle title="CBT / Ujian Online" />
        <Card>
          <p className="py-6 text-center text-sm text-slate-500">
            Ujian tidak ditemukan atau bukan untuk rombelmu.
          </p>
        </Card>
      </>
    );
  }

  const rekap = staf
    ? await prisma.pengerjaanUjian.findMany({
        where: { ujianId: id },
        include: { jawaban: { include: { bankSoal: true } } },
        orderBy: { mulaiAt: "asc" },
      })
    : [];
  const siswaMap = new Map(
    (
      await prisma.siswa.findMany({
        where: {
          madrasahId: session.madrasahId,
          id: { in: rekap.map((r) => r.siswaId) },
        },
        select: { id: true, nama: true },
      })
    ).map((s) => [s.id, s.nama]),
  );
  const soalTampil =
    ujian.acakSoal && pengerjaanSaya
      ? acakDeterministik(ujian.soal, pengerjaanSaya.id)
      : ujian.soal;
  const sekarang = new Date();
  const dalamJadwal = sekarang >= ujian.mulaiAt && sekarang <= ujian.selesaiAt;

  return (
    <>
      <PageTitle
        title={ujian.judul}
        description={`${ujian.mataPelajaran.nama} · Rombel ${ujian.rombel.nama} · ${ujian.durasiMenit} menit · ${ujian.mulaiAt.toLocaleString("id-ID")} — ${ujian.selesaiAt.toLocaleString("id-ID")}`}
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <GuruScopeNotice scope={scope} />

      {session.role === "SISWA" && !pengerjaanSaya ? (
        <Card>
          <h2 className="mb-2 font-bold">Mulai Ujian</h2>
          <p className="mb-4 text-sm leading-6 text-slate-600">
            {ujian.status !== "TERBIT"
              ? "Ujian ini belum diterbitkan guru."
              : !dalamJadwal
                ? `Ujian hanya dapat dimulai pada jadwalnya (${ujian.mulaiAt.toLocaleString("id-ID")} — ${ujian.selesaiAt.toLocaleString("id-ID")}).`
                : ujian.token
                  ? "Ujian ini memakai token. Token diberikan oleh guru pengawas di ruang ujian saat ujian dimulai — minta token ke guru, masukkan persis seperti yang diberikan, dan jangan bagikan ke teman. Token hanya diminta sekali saat mulai; setelah itu jawaban tersimpan otomatis."
                  : "Ujian ini tanpa token. Setelah mulai, jawaban tersimpan otomatis di server dan ada timer batas waktu."}
          </p>
          {ujian.status === "TERBIT" && dalamJadwal ? (
            <form action={mulaiUjian} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="ujianId" value={ujian.id} />
              {ujian.token ? (
                <div className="w-full max-w-xs">
                  <Field label="Token dari guru pengawas">
                    <input
                      name="token"
                      required
                      placeholder="Masukkan token"
                      className={inputClass}
                    />
                  </Field>
                </div>
              ) : null}
              <button className={buttonClass}>Mulai Ujian</button>
            </form>
          ) : null}
        </Card>
      ) : null}

      {session.role === "SISWA" && pengerjaanSaya ? (
        pengerjaanSaya.status === "SELESAI" ? (
          <Card>
            <p className="font-bold">
              Ujian selesai. Nilai sementara/akhir: {pengerjaanSaya.totalNilai ?? 0}
            </p>
            <p className="text-sm text-slate-600">
              Nilai pilihan ganda dihitung otomatis. Esai dapat menambah nilai
              setelah dinilai guru.
            </p>
          </Card>
        ) : (
          <Card>
            <p className="mb-4 text-sm leading-6 text-slate-600">
              Satu soal tampil setiap layar. Gunakan tombol nomor soal untuk
              berpindah; nomor hijau berarti sudah terjawab. Jawaban tersimpan
              otomatis di server (indikator Menyimpan/Tersimpan di atas soal),
              jadi aman bila halaman dimuat ulang. Batas waktu:{" "}
              <strong>
                {batasPengerjaan(
                  pengerjaanSaya.mulaiAt,
                  ujian.durasiMenit,
                  ujian.selesaiAt,
                ).toLocaleString("id-ID")}
              </strong>
              .
            </p>
            <CbtPengerjaan
              ujianId={ujian.id}
              batasWaktuIso={batasPengerjaan(
                pengerjaanSaya.mulaiAt,
                ujian.durasiMenit,
                ujian.selesaiAt,
              ).toISOString()}
              soal={soalTampil.map((s) => {
                const opsi = Array.isArray(s.bankSoal.opsi)
                  ? (s.bankSoal.opsi as string[])
                  : [];
                return {
                  bankSoalId: s.bankSoalId,
                  pertanyaan: s.bankSoal.pertanyaan,
                  jenis: s.bankSoal.jenis,
                  opsi: ujian.acakOpsi
                    ? acakDeterministik(opsi, pengerjaanSaya.id + s.bankSoalId)
                    : opsi,
                  poin: s.poin,
                  jawabanAwal:
                    pengerjaanSaya.jawaban.find((x) => x.bankSoalId === s.bankSoalId)
                      ?.jawaban ?? "",
                };
              })}
            />
          </Card>
        )
      ) : null}

      {session.role === "WALI_MURID" ? (
        <Card>
          {pengerjaanSaya
            ? `Hasil anak: ${pengerjaanSaya.status}${pengerjaanSaya.totalNilai !== null ? ` · Nilai ${pengerjaanSaya.totalNilai}` : ""}`
            : "Anak belum mengerjakan ujian ini."}
        </Card>
      ) : null}

      {staf ? (
        <div className="grid gap-4">
          <Card>
            <h2 className="mb-3 font-bold">Preview Soal (staf)</h2>
            <p className="mb-3 text-sm text-slate-600">
              Preview hanya untuk Admin/Kepala/Guru ampuan. Siswa melihat soal
              satu per layar dengan urutan/opsi acak sesuai pengaturan ujian.
              {ujian.token ? " Ujian ini memakai token dari guru pengawas." : " Ujian ini tanpa token."}
            </p>
            <ol className="space-y-4">
              {ujian.soal.map((s, i) => {
                const opsi = Array.isArray(s.bankSoal.opsi)
                  ? (s.bankSoal.opsi as string[])
                  : [];
                return (
                  <li key={s.bankSoalId} className="rounded-xl border border-slate-200 p-4">
                    <p className="font-semibold">
                      {i + 1}. {s.bankSoal.pertanyaan}{" "}
                      <span className="text-sm font-normal text-slate-500">
                        ({s.bankSoal.jenis === "ESAI" ? "Esai" : "Pilihan ganda"} · {s.poin} poin)
                      </span>
                    </p>
                    {opsi.length ? (
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                        {opsi.map((o) => (
                          <li key={o} className={o === s.bankSoal.jawabanBenar ? "font-bold text-emerald-800" : ""}>
                            {o}
                            {o === s.bankSoal.jawabanBenar ? " ✓ kunci" : ""}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ol>
            {!ujian.soal.length ? <p className="text-sm text-slate-500">Belum ada soal.</p> : null}
          </Card>

          <Card>
            <h2 className="mb-3 font-bold">Rekap Hasil Rombel {ujian.rombel.nama}</h2>
            {!rekap.length ? (
              <p>Belum ada pengerjaan.</p>
            ) : (
              rekap.map((r) => (
                <div key={r.id} className="border-b py-3">
                  <p className="font-semibold">
                    {siswaMap.get(r.siswaId) ?? r.siswaId} · {r.status} · Nilai{" "}
                    {r.totalNilai ?? "-"}
                  </p>
                  {r.jawaban
                    .filter((j) => j.bankSoal.jenis === "ESAI")
                    .map((j) =>
                      penulis ? (
                        <form
                          key={j.id}
                          action={nilaiEsai}
                          className="mt-2 flex flex-wrap items-end gap-2"
                        >
                          <input type="hidden" name="ujianId" value={ujian.id} />
                          <input type="hidden" name="jawabanId" value={j.id} />
                          <div className="min-w-64 flex-1 text-sm">
                            <strong>Esai:</strong> {j.bankSoal.pertanyaan}
                            <br />
                            <em>{j.jawaban || "(kosong)"}</em>
                            {j.nilai === null ? (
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
                            defaultValue={j.nilai ?? 0}
                            aria-label="Nilai esai"
                            className={inputClass}
                          />
                          <button className={buttonClass}>Nilai Esai</button>
                        </form>
                      ) : (
                        <p key={j.id} className="mt-2 text-sm">
                          <strong>Esai:</strong> {j.bankSoal.pertanyaan}
                          <br />
                          <em>{j.jawaban || "(kosong)"}</em> · Nilai:{" "}
                          {j.nilai ?? "menunggu dinilai guru"}
                        </p>
                      ),
                    )}
                </div>
              ))
            )}
          </Card>
        </div>
      ) : null}
    </>
  );
}
