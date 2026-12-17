import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { tenantPunyaFitur } from "@/lib/fitur";
import { temaSatuanTenant } from "@/lib/tema-server";
import {
  ambilGuruScope,
  kunciPasangan,
  wherePasanganScope,
} from "@/lib/guru-scope";
import { GuruScopeNotice } from "@/components/guru-scope-notice";
import {
  HARI_LABEL,
  formatTanggal,
  hariDariTanggal,
  menitKeJam,
  parseTanggal,
  tanggalHariIni,
} from "@/lib/kegiatan";
import { Card, PageTitle } from "@/components/ui";

/**
 * Kelas Saya: ringkasan kerja Guru hari ini, terbatas pada rombel/mapel
 * ampuan + rombel wali kelas tahun ajaran/semester aktif.
 * Tema mengikuti tenant (SIM Sekolah biru / SIM Madrasah emerald-emas).
 */
export default async function KelasSayaPage() {
  const session = await requireRole(["GURU"]);
  const madrasahId = session.madrasahId;
  const scope = await ambilGuruScope(session);
  const { tema, satuan } = await temaSatuanTenant(madrasahId);
  const aksen =
    tema === "madrasah"
      ? {
          hero: "from-emerald-800 to-emerald-950",
          badge: "bg-amber-400/20 text-amber-100 ring-amber-300/40",
          tautan: "bg-emerald-50 text-emerald-900 ring-emerald-100 hover:bg-emerald-100",
          angka: "text-emerald-950",
        }
      : {
          hero: "from-blue-800 to-slate-950",
          badge: "bg-sky-400/20 text-sky-100 ring-sky-300/40",
          tautan: "bg-blue-50 text-blue-900 ring-blue-100 hover:bg-blue-100",
          angka: "text-blue-950",
        };

  const tanggalStr = tanggalHariIni();
  const tanggal = parseTanggal(tanggalStr)!;
  const hariIni = hariDariTanggal(tanggalStr);
  const sekarang = new Date();
  const [cbtAktif, lmsAktif] = await Promise.all([
    tenantPunyaFitur(madrasahId, "CBT_UJIAN_ONLINE"),
    tenantPunyaFitur(madrasahId, "LMS_KELAS_ONLINE"),
  ]);

  const [
    jadwalHariIni,
    penempatan,
    absensiHariIni,
    jurnalHariIni,
    tugasMenunggu,
    esaiMenunggu,
    ujianAktif,
  ] = await Promise.all([
    scope.guruIds.length && scope.tahunAjaranId
      ? prisma.jadwalPelajaran.findMany({
          where: {
            madrasahId,
            guruId: { in: scope.guruIds },
            tahunAjaranId: scope.tahunAjaranId,
            ...(scope.semesterId ? { semesterId: scope.semesterId } : {}),
            hari: hariIni,
          },
          orderBy: { jamMulaiMenit: "asc" },
          include: { rombel: true, mataPelajaran: true, ruang: true },
        })
      : [],
    scope.rombelIds.length && scope.tahunAjaranId
      ? prisma.penempatanSiswa.findMany({
          where: {
            madrasahId,
            rombelId: { in: scope.rombelIds },
            tahunAjaranId: scope.tahunAjaranId,
            siswa: { deletedAt: null, status: "AKTIF" },
          },
          select: { rombelId: true, siswaId: true },
        })
      : [],
    scope.rombelIds.length
      ? prisma.absensiSiswa.findMany({
          where: {
            madrasahId,
            tanggal,
            siswa: {
              penempatanSiswa: {
                some: {
                  rombelId: { in: scope.rombelIds },
                  ...(scope.tahunAjaranId ? { tahunAjaranId: scope.tahunAjaranId } : {}),
                },
              },
            },
          },
          select: { siswaId: true },
        })
      : [],
    scope.guruIds.length
      ? prisma.jurnalMengajar.findMany({
          where: { madrasahId, guruId: { in: scope.guruIds }, tanggal },
          select: { rombelId: true, mataPelajaranId: true },
        })
      : [],
    lmsAktif && scope.pengampu.length
      ? prisma.pengumpulanTugas.findMany({
          where: {
            nilai: null,
            tugas: { kelasOnline: { madrasahId, ...wherePasanganScope(scope) } },
          },
          orderBy: { createdAt: "asc" },
          take: 6,
          include: {
            tugas: { include: { kelasOnline: { include: { rombel: true, mataPelajaran: true } } } },
          },
        })
      : [],
    cbtAktif && scope.pengampu.length
      ? prisma.jawabanUjian.findMany({
          where: {
            nilai: null,
            jawaban: { not: "" },
            bankSoal: { jenis: "ESAI" },
            pengerjaan: {
              status: "SELESAI",
              ujian: { madrasahId, ...wherePasanganScope(scope) },
            },
          },
          take: 6,
          include: {
            pengerjaan: {
              include: { ujian: { include: { rombel: true, mataPelajaran: true } } },
            },
          },
        })
      : [],
    cbtAktif && scope.pengampu.length
      ? prisma.ujian.findMany({
          where: {
            madrasahId,
            status: "TERBIT",
            mulaiAt: { lte: sekarang },
            selesaiAt: { gte: sekarang },
            ...wherePasanganScope(scope),
          },
          orderBy: { selesaiAt: "asc" },
          include: {
            rombel: true,
            mataPelajaran: true,
            _count: { select: { soal: true, pengerjaan: true } },
          },
        })
      : [],
  ]);

  const siswaPerRombel = new Map<string, string[]>();
  for (const p of penempatan) {
    siswaPerRombel.set(p.rombelId, [...(siswaPerRombel.get(p.rombelId) ?? []), p.siswaId]);
  }
  const siswaTerabsen = new Set(absensiHariIni.map((a) => a.siswaId));
  const labelRombel = new Map<string, string>();
  for (const p of scope.pengampu) {
    if (p.labelRombel) labelRombel.set(p.rombelId, p.labelRombel);
  }
  for (const r of scope.rombelWali) labelRombel.set(r.id, r.label ?? r.nama);

  const absensiBelum = scope.rombelIds
    .map((rombelId) => {
      const siswaIds = siswaPerRombel.get(rombelId) ?? [];
      const terisi = siswaIds.filter((id) => siswaTerabsen.has(id)).length;
      return {
        rombelId,
        label: labelRombel.get(rombelId) ?? "Rombel",
        total: siswaIds.length,
        terisi,
        belum: siswaIds.length - terisi,
      };
    })
    .filter((r) => r.total > 0 && r.belum > 0);

  const jurnalSudah = new Set(
    jurnalHariIni.map((j) => kunciPasangan(j.rombelId, j.mataPelajaranId)),
  );
  const jurnalBelum = jadwalHariIni.filter(
    (j) => !jurnalSudah.has(kunciPasangan(j.rombelId, j.mataPelajaranId)),
  );

  const namaSiswa = new Map(
    (
      await prisma.siswa.findMany({
        where: {
          madrasahId,
          id: {
            in: [
              ...tugasMenunggu.map((t) => t.siswaId),
              ...esaiMenunggu.map((e) => e.pengerjaan.siswaId),
            ],
          },
        },
        select: { id: true, nama: true },
      })
    ).map((s) => [s.id, s.nama]),
  );

  const tautanAksi = [
    { href: "/absensi/siswa", label: "Absensi Siswa" },
    { href: "/jurnal", label: "Jurnal Mengajar" },
    { href: "/nilai", label: "Penilaian" },
    { href: "/rapor", label: "Rapor" },
    ...(cbtAktif ? [{ href: "/cbt", label: "CBT / Ujian" }] : []),
    ...(lmsAktif ? [{ href: "/lms", label: "LMS / Kelas Online" }] : []),
    { href: "/jadwal", label: "Jadwal Saya" },
    { href: "/master/siswa", label: "Siswa Kelas Saya" },
  ];

  const ringkasan = [
    {
      label: "Jadwal hari ini",
      nilai: jadwalHariIni.length,
      detail: `${HARI_LABEL[hariIni]}, ${formatTanggal(tanggal)}`,
    },
    {
      label: "Kelas/mapel ampuan",
      nilai: scope.pengampu.length,
      detail: `${scope.rombelAmpuanIds.length} rombel · ${scope.mapelIds.length} mata pelajaran`,
    },
    {
      label: "Rombel wali kelas",
      nilai: scope.rombelWali.length,
      detail: scope.rombelWali.map((r) => r.nama).join(", ") || "Belum ada",
    },
    {
      label: "Menunggu tindakan",
      nilai:
        absensiBelum.length +
        jurnalBelum.length +
        tugasMenunggu.length +
        esaiMenunggu.length,
      detail: "Absensi, jurnal, tugas & esai belum dinilai",
    },
  ];

  return (
    <>
      <PageTitle
        title="Kelas Saya"
        description={`Ringkasan mengajar di ${satuan} ini: hanya rombel/mata pelajaran ampuan dan rombel wali kelasmu pada tahun ajaran/semester aktif.`}
      />
      <GuruScopeNotice scope={scope} />

      <section
        className={`animate-naik mb-6 overflow-hidden rounded-3xl bg-gradient-to-br ${aksen.hero} p-5 text-white shadow-lg sm:p-6`}
      >
        <p className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1 ${aksen.badge}`}>
          {HARI_LABEL[hariIni]} · {formatTanggal(tanggal)}
        </p>
        <h2 className="mt-3 text-xl font-bold sm:text-2xl">
          {scope.guru ? `Halo, ${scope.guru.nama}` : `Halo, ${session.nama}`}
        </h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-white/85">
          {scope.kosong
            ? "Belum ada kelas yang terhubung ke akunmu. Hubungi Admin agar data Guru, pengampu, atau wali kelasmu diatur."
            : `${jadwalHariIni.length} jadwal mengajar hari ini, ${absensiBelum.length} rombel absensinya belum lengkap, ${jurnalBelum.length} jurnal belum diisi.`}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {tautanAksi.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="inline-flex min-h-10 items-center rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/20"
            >
              {t.label}
            </Link>
          ))}
        </div>
      </section>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ringkasan.map((r) => (
          <Card key={r.label}>
            <p className="text-sm font-medium text-slate-500">{r.label}</p>
            <p className={`mt-1 text-3xl font-extrabold tabular-nums ${aksen.angka}`}>
              {r.nilai}
            </p>
            <p className="mt-1 text-sm text-slate-600">{r.detail}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-bold">Jadwal Mengajar Hari Ini</h2>
          {jadwalHariIni.length ? (
            <ul className="space-y-3">
              {jadwalHariIni.map((j) => (
                <li
                  key={j.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-100 p-3.5"
                >
                  <div>
                    <p className="font-semibold">
                      {menitKeJam(j.jamMulaiMenit)}–{menitKeJam(j.jamSelesaiMenit)} ·{" "}
                      {j.mataPelajaran.nama}
                    </p>
                    <p className="text-sm text-slate-600">
                      Rombel {j.rombel.nama}
                      {j.ruang ? ` · ${j.ruang.nama}` : ""}
                      {jurnalSudah.has(kunciPasangan(j.rombelId, j.mataPelajaranId))
                        ? " · Jurnal sudah diisi"
                        : " · Jurnal belum diisi"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/absensi/siswa?tanggal=${tanggalStr}&rombelId=${j.rombelId}`}
                      className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${aksen.tautan}`}
                    >
                      Absensi
                    </Link>
                    <Link
                      href={`/jurnal?rombelId=${j.rombelId}&mataPelajaranId=${j.mataPelajaranId}`}
                      className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${aksen.tautan}`}
                    >
                      Jurnal
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              Tidak ada jadwal mengajar hari ini
              {scope.kosong ? " karena kelasmu belum diatur Admin" : ""}.
            </p>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">Perlu Tindakan Hari Ini</h2>
          <div className="space-y-4 text-sm">
            <div>
              <h3 className="font-semibold">Absensi belum lengkap</h3>
              {absensiBelum.length ? (
                <ul className="mt-1.5 space-y-1.5">
                  {absensiBelum.map((r) => (
                    <li key={r.rombelId} className="flex flex-wrap justify-between gap-2">
                      <span>
                        {r.label}: {r.terisi}/{r.total} terisi ({r.belum} belum)
                      </span>
                      <Link
                        href={`/absensi/siswa?tanggal=${tanggalStr}&rombelId=${r.rombelId}`}
                        className="font-semibold text-emerald-800 underline"
                      >
                        Isi absensi
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-500">
                  {scope.rombelIds.length
                    ? "Absensi semua rombel ampuan/wali sudah lengkap hari ini."
                    : "Belum ada rombel ampuan/wali."}
                </p>
              )}
            </div>
            <div>
              <h3 className="font-semibold">Jurnal belum diisi</h3>
              {jurnalBelum.length ? (
                <ul className="mt-1.5 space-y-1.5">
                  {jurnalBelum.map((j) => (
                    <li key={j.id} className="flex flex-wrap justify-between gap-2">
                      <span>
                        {j.mataPelajaran.nama} · Rombel {j.rombel.nama} (
                        {menitKeJam(j.jamMulaiMenit)})
                      </span>
                      <Link
                        href={`/jurnal?rombelId=${j.rombelId}&mataPelajaranId=${j.mataPelajaranId}`}
                        className="font-semibold text-emerald-800 underline"
                      >
                        Isi jurnal
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-500">
                  {jadwalHariIni.length
                    ? "Jurnal semua jadwal hari ini sudah diisi."
                    : "Tidak ada jadwal hari ini yang perlu dijurnalkan."}
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">Kelas & Mata Pelajaran Ampuan</h2>
          {scope.pengampu.length ? (
            <ul className="space-y-3">
              {scope.pengampu.map((p) => (
                <li
                  key={kunciPasangan(p.rombelId, p.mataPelajaranId)}
                  className="rounded-2xl border border-slate-100 p-3.5"
                >
                  <p className="font-semibold">
                    {p.namaMapel} · {p.labelRombel ?? p.namaRombel}
                  </p>
                  <p className="text-sm text-slate-600">
                    {(siswaPerRombel.get(p.rombelId) ?? []).length} siswa aktif
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-sm font-semibold">
                    <Link className={`rounded-full px-3 py-1.5 ring-1 ${aksen.tautan}`} href={`/absensi/siswa?rombelId=${p.rombelId}`}>
                      Absensi
                    </Link>
                    <Link className={`rounded-full px-3 py-1.5 ring-1 ${aksen.tautan}`} href={`/nilai?rombelId=${p.rombelId}&mataPelajaranId=${p.mataPelajaranId}`}>
                      Nilai
                    </Link>
                    <Link className={`rounded-full px-3 py-1.5 ring-1 ${aksen.tautan}`} href={`/rapor?rombelId=${p.rombelId}`}>
                      Rapor
                    </Link>
                    {cbtAktif ? (
                      <Link className={`rounded-full px-3 py-1.5 ring-1 ${aksen.tautan}`} href="/cbt">
                        CBT
                      </Link>
                    ) : null}
                    {lmsAktif ? (
                      <Link className={`rounded-full px-3 py-1.5 ring-1 ${aksen.tautan}`} href="/lms">
                        LMS
                      </Link>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              Belum ada mata pelajaran ampuan. Hubungi Admin untuk mengatur pengampu.
            </p>
          )}
          {scope.rombelWali.length ? (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h3 className="mb-2 font-semibold">Rombel Wali Kelas</h3>
              <ul className="space-y-2 text-sm">
                {scope.rombelWali.map((r) => (
                  <li key={r.id} className="flex flex-wrap justify-between gap-2">
                    <span>
                      {r.label ?? r.nama} · {(siswaPerRombel.get(r.id) ?? []).length} siswa aktif
                    </span>
                    <span className="flex gap-3 font-semibold">
                      <Link href={`/absensi/siswa?rombelId=${r.id}`} className="text-emerald-800 underline">
                        Absensi
                      </Link>
                      <Link href={`/rapor?rombelId=${r.id}`} className="text-emerald-800 underline">
                        Rapor & sikap
                      </Link>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">Tugas & Esai Menunggu Nilai</h2>
          {!lmsAktif && !cbtAktif ? (
            <p className="text-sm text-slate-500">
              Fitur LMS/CBT belum aktif untuk {satuan} ini.
            </p>
          ) : tugasMenunggu.length === 0 && esaiMenunggu.length === 0 ? (
            <p className="text-sm text-slate-500">
              Tidak ada tugas LMS atau esai CBT yang menunggu nilai.
            </p>
          ) : (
            <ul className="space-y-3 text-sm">
              {tugasMenunggu.map((t) => (
                <li key={t.id} className="flex flex-wrap justify-between gap-2">
                  <span>
                    <strong>Tugas:</strong> {t.tugas.judul} ·{" "}
                    {namaSiswa.get(t.siswaId) ?? "Siswa"} · Rombel{" "}
                    {t.tugas.kelasOnline.rombel.nama} ·{" "}
                    {t.tugas.kelasOnline.mataPelajaran.nama}
                  </span>
                  <Link href={`/lms/${t.tugas.kelasOnlineId}`} className="font-semibold text-emerald-800 underline">
                    Nilai tugas
                  </Link>
                </li>
              ))}
              {esaiMenunggu.map((e) => (
                <li key={e.id} className="flex flex-wrap justify-between gap-2">
                  <span>
                    <strong>Esai CBT:</strong> {e.pengerjaan.ujian.judul} ·{" "}
                    {namaSiswa.get(e.pengerjaan.siswaId) ?? "Siswa"} · Rombel{" "}
                    {e.pengerjaan.ujian.rombel.nama}
                  </span>
                  <Link href={`/cbt/${e.pengerjaan.ujianId}`} className="font-semibold text-emerald-800 underline">
                    Nilai esai
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mb-3 mt-6 font-bold">Ujian CBT Aktif</h2>
          {!cbtAktif ? (
            <p className="text-sm text-slate-500">Fitur CBT belum aktif.</p>
          ) : ujianAktif.length ? (
            <ul className="space-y-3 text-sm">
              {ujianAktif.map((u) => (
                <li key={u.id} className="flex flex-wrap justify-between gap-2">
                  <span>
                    <strong>{u.judul}</strong> · {u.mataPelajaran.nama} · Rombel{" "}
                    {u.rombel.nama} · {u._count.soal} soal · {u._count.pengerjaan}{" "}
                    pengerjaan · berakhir {u.selesaiAt.toLocaleString("id-ID")}
                  </span>
                  <Link href={`/cbt/${u.id}`} className="font-semibold text-emerald-800 underline">
                    Rekap & preview
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              Tidak ada ujian aktif untuk kelas ampuanmu saat ini.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
