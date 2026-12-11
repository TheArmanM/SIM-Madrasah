import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  formatTanggal,
  hariDariTanggal,
  menitKeJam,
  parseTanggal,
  STATUS_ABSENSI_LABEL,
  STATUS_ABSENSI_LIST,
  tanggalHariIni,
} from "@/lib/kegiatan";
import { redirect } from "next/navigation";
import { requireSession, ROLE_LABEL } from "@/lib/auth";
import {
  Card,
  EmptyRow,
  ErrorBanner,
  StatusBadge,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

const IKON_KARTU: Record<string, string[]> = {
  siswa: [
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  ],
  guru: [
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
    "M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  ],
  rombel: ["m12 4 10 5-10 5L2 9Z", "M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5", "M22 9v5"],
  mapel: [
    "M2 5c3-1.5 6-1.5 10 1 4-2.5 7-2.5 10-1v14c-3-1.5-6-1.5-10 1-4-2.5-7-2.5-10-1Z",
    "M12 6v14",
  ],
  madrasah: ["M3 21h18", "M5 21V7l7-4 7 4v14", "M9 21v-6h6v6"],
  pengguna: [
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
    "M19 8v6M22 11h-6",
  ],
};

function IkonKartu({ jenis }: { jenis: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-900 text-amber-200 shadow-lg shadow-emerald-900/25 ring-1 ring-emerald-700/40 transition duration-300 group-hover:scale-105">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 sm:h-6 sm:w-6"
      >
        {(IKON_KARTU[jenis] ?? IKON_KARTU.siswa).map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </span>
  );
}

function KartuStatistik({
  label,
  nilai,
  jenis,
  href,
  jeda,
}: {
  label: string;
  nilai: number;
  jenis: string;
  href?: string;
  jeda: number;
}) {
  const isi = (
    <div
      className="animate-naik group relative overflow-hidden rounded-2xl border border-emerald-900/[0.07] bg-white p-4 shadow-[0_2px_16px sm:p-5_-6px_rgba(2,44,34,0.14)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_-14px_rgba(2,44,34,0.3)]"
      style={{ animationDelay: `${jeda}ms` }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-700 via-emerald-500 to-amber-400 opacity-80"
      />
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-slate-500 sm:text-sm">{label}</p>
          <p className="mt-1 font-serif text-3xl font-bold sm:text-4xl leading-none text-emerald-950">
            {nilai}
          </p>
        </div>
        <IkonKartu jenis={jenis} />
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-emerald-700">
      {isi}
    </Link>
  ) : (
    isi
  );
}

function Sapaan({
  judul,
  teks,
  lencana,
}: {
  judul: string;
  teks: string;
  lencana: string;
}) {
  return (
    <section className="animate-naik relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-800 via-emerald-950 to-[#022c22] px-5 py-6 text-white sm:px-8 sm:py-7 shadow-xl shadow-emerald-950/25 sm:px-8">
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full text-white/[0.05]">
        <defs>
          <pattern id="pola-sapaan" width="72" height="72" patternUnits="userSpaceOnUse">
            <g fill="none" stroke="currentColor" strokeWidth="1">
              <rect x="22" y="22" width="28" height="28" />
              <rect x="22" y="22" width="28" height="28" transform="rotate(45 36 36)" />
              <circle cx="36" cy="36" r="4" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pola-sapaan)" />
      </svg>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-amber-400/20 blur-3xl"
      />
      <div className="relative">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-200 ring-1 ring-white/15 backdrop-blur">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-300" />
          {lencana}
        </span>
        <h1 className="mt-3 font-serif text-3xl font-bold leading-tight sm:text-4xl">
          {judul}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-emerald-100/85">
          {teks}
        </p>
      </div>
    </section>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await requireSession();
  if (session.role === "SISWA" || session.role === "WALI_MURID") {
    redirect("/portal");
  }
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
    const totalSiswa = madrasahList.reduce((n, m) => n + m._count.siswa, 0);
    const totalGuru = madrasahList.reduce((n, m) => n + m._count.guru, 0);
    return (
      <>
        <Sapaan
          lencana="Platform SIM Madrasah"
          judul={`Selamat datang, ${session.nama}`}
          teks="Pantau seluruh madrasah yang terdaftar di platform dari satu tempat."
        />
        <ErrorBanner message={banner} />
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <KartuStatistik label="Madrasah Terdaftar" nilai={madrasahList.length} jenis="madrasah" jeda={0} />
          <KartuStatistik label="Total Pengguna" nilai={totalPengguna} jenis="pengguna" jeda={80} />
          <KartuStatistik label="Total Guru" nilai={totalGuru} jenis="guru" jeda={160} />
          <KartuStatistik label="Total Siswa" nilai={totalSiswa} jenis="siswa" jeda={240} />
        </div>
        <div className="animate-naik" style={{ animationDelay: "300ms" }}>
          <Card>
            <h2 className="mb-3 font-serif text-lg font-bold text-emerald-950">
              Madrasah Terdaftar
            </h2>
            <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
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
                        <td className={`${tdClass} font-medium`}>{m.nama}</td>
                        <td className={tdClass}>{m.slug}</td>
                        <td className={tdClass}>{m._count.memberships}</td>
                        <td className={tdClass}>{m._count.guru}</td>
                        <td className={tdClass}>{m._count.siswa}</td>
                        <td className={tdClass}>
                          <StatusBadge>{m.isAktif ? "Aktif" : "Nonaktif"}</StatusBadge>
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

  // Dashboard tenant: semua hitungan terfilter madrasahId dari sesi.
  const madrasahId = session.madrasahId;
  const tanggalStr = tanggalHariIni();
  const tanggal = parseTanggal(tanggalStr)!;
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

  const [jadwalHariIni, absensiHariIni, agendaBerikutnya] = await Promise.all([
    tahunAktif && semesterAktif
      ? prisma.jadwalPelajaran.findMany({
          where: {
            madrasahId,
            tahunAjaranId: tahunAktif.id,
            semesterId: semesterAktif.id,
            hari: hariDariTanggal(tanggalStr),
          },
          orderBy: { jamMulaiMenit: "asc" },
          take: 8,
          include: { rombel: true, mataPelajaran: true, guru: true, ruang: true },
        })
      : Promise.resolve([]),
    prisma.absensiSiswa.groupBy({
      by: ["status"],
      where: { madrasahId, tanggal },
      _count: { _all: true },
    }),
    prisma.agendaMadrasah.findFirst({
      where: {
        madrasahId,
        OR: [{ tanggalMulai: { gte: tanggal } }, { tanggalSelesai: { gte: tanggal } }],
      },
      orderBy: { tanggalMulai: "asc" },
    }),
  ]);
  const totalAbsensi = absensiHariIni.reduce((n, a) => n + a._count._all, 0);
  const hadirHariIni =
    absensiHariIni.find((a) => a.status === "HADIR")?._count._all ?? 0;
  const maksAbsensi = Math.max(
    1,
    ...STATUS_ABSENSI_LIST.map(
      (s) => absensiHariIni.find((a) => a.status === s)?._count._all ?? 0,
    ),
  );
  const persenHadir =
    totalAbsensi > 0 ? Math.round((hadirHariIni / totalAbsensi) * 100) : 0;

  const kartu = [
    { label: "Siswa Aktif", nilai: siswa, jenis: "siswa", href: "/master/siswa" },
    { label: "Guru Aktif", nilai: guru, jenis: "guru", href: "/master/guru" },
    { label: "Rombel", nilai: rombel, jenis: "rombel", href: "/master/jenjang" },
    { label: "Mata Pelajaran", nilai: mapel, jenis: "mapel", href: "/master/mata-pelajaran" },
  ];

  return (
    <>
      <Sapaan
        lencana={`${session.madrasahNama ?? "Madrasah"}${tahunAktif ? ` · ${tahunAktif.nama}` : ""}${semesterAktif ? ` · Semester ${semesterAktif.tipe === "GANJIL" ? "Ganjil" : "Genap"}` : ""}`}
        judul={`Selamat datang, ${session.nama}`}
        teks={`Anda masuk sebagai ${session.role ? ROLE_LABEL[session.role] : "pengguna"}. Tahun ajaran aktif: ${tahunAktif?.nama ?? "belum diatur"}${semesterAktif ? `, semester ${semesterAktif.tipe === "GANJIL" ? "Ganjil" : "Genap"}` : ""}. Berikut ringkasan madrasah hari ini.`}
      />
      <ErrorBanner message={banner} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {kartu.map((k, i) => (
          <KartuStatistik key={k.label} {...k} jeda={i * 80} />
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <div className="animate-naik lg:col-span-3" style={{ animationDelay: "320ms" }}>
          <Card className="h-full">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-emerald-950">
                Jadwal Hari Ini
              </h2>
              <Link
                href="/jadwal"
                className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-100 transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                Lihat jadwal
              </Link>
            </div>
            {jadwalHariIni.length === 0 ? (
              <p className="rounded-2xl bg-emerald-50/60 px-4 py-6 text-center text-sm text-slate-500">
                Tidak ada jadwal hari ini.
              </p>
            ) : (
              <ol className="relative space-y-1 before:absolute before:bottom-3 before:left-[52px] before:top-3 before:w-px before:bg-gradient-to-b before:from-emerald-200 before:via-emerald-100 before:to-transparent sm:before:left-[60px]">
                {jadwalHariIni.map((j) => (
                  <li
                    key={j.id}
                    className="relative flex items-start gap-3 rounded-2xl px-2 py-2.5 transition duration-300 hover:bg-emerald-50/70 sm:gap-4"
                  >
                    <span className="w-11 shrink-0 pt-0.5 text-right text-xs font-bold tabular-nums text-emerald-800 sm:w-12 sm:text-sm">
                      {menitKeJam(j.jamMulaiMenit)}
                    </span>
                    <span
                      aria-hidden="true"
                      className="relative z-[1] mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-gradient-to-br from-amber-300 to-amber-500 ring-4 ring-amber-100"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-900">
                        {j.mataPelajaran.nama}
                        <span className="font-normal text-slate-500">
                          {" "}
                          · {j.rombel.nama}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {menitKeJam(j.jamMulaiMenit)}–{menitKeJam(j.jamSelesaiMenit)} ·{" "}
                        {j.guru.nama}
                        {j.ruang ? ` · ${j.ruang.nama}` : ""}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="animate-naik lg:col-span-2" style={{ animationDelay: "400ms" }}>
          <Card className="h-full">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-emerald-950">
                Kehadiran Hari Ini
              </h2>
              <Link
                href="/absensi/siswa"
                className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-100 transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                Isi absensi
              </Link>
            </div>
            {totalAbsensi === 0 ? (
              <p className="rounded-2xl bg-amber-50/70 px-4 py-6 text-center text-sm text-amber-900">
                Absensi siswa hari ini belum diisi.
              </p>
            ) : (
              <>
                <div className="flex items-end justify-between">
                  <p className="text-sm text-slate-600">
                    <span className="font-serif text-3xl font-bold text-emerald-950">
                      {persenHadir}%
                    </span>{" "}
                    hadir
                  </p>
                  <p className="text-xs text-slate-500">
                    {hadirHariIni} dari {totalAbsensi} tercatat
                  </p>
                </div>
                <div
                  className="mt-4 flex h-36 items-end gap-2 sm:gap-3"
                  role="img"
                  aria-label={`Grafik kehadiran: ${STATUS_ABSENSI_LIST.map(
                    (s) =>
                      `${STATUS_ABSENSI_LABEL[s]} ${absensiHariIni.find((a) => a.status === s)?._count._all ?? 0}`,
                  ).join(", ")}`}
                >
                  {STATUS_ABSENSI_LIST.map((status, i) => {
                    const jumlah =
                      absensiHariIni.find((a) => a.status === status)?._count
                        ._all ?? 0;
                    const tinggi = Math.max(4, (jumlah / maksAbsensi) * 100);
                    return (
                      <div key={status} className="flex flex-1 flex-col items-center gap-1.5">
                        <span className="text-xs font-bold tabular-nums text-emerald-950">
                          {jumlah}
                        </span>
                        <div className="flex h-24 w-full items-end rounded-t-xl bg-emerald-50/80">
                          <div
                            className={`animate-batang w-full rounded-t-xl ${
                              status === "HADIR"
                                ? "bg-gradient-to-t from-emerald-800 to-emerald-500"
                                : status === "ALPA"
                                  ? "bg-gradient-to-t from-red-700 to-red-400"
                                  : "bg-gradient-to-t from-amber-500 to-amber-300"
                            }`}
                            style={{
                              height: `${tinggi}%`,
                              animationDelay: `${i * 90}ms`,
                            }}
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-500">
                          {STATUS_ABSENSI_LABEL[status]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            <div className="mt-5 border-t border-dashed border-emerald-100 pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700/70">
                Agenda Berikutnya
              </p>
              {agendaBerikutnya ? (
                <p className="mt-1.5 text-sm text-slate-800">
                  <span className="font-semibold">{agendaBerikutnya.judul}</span>
                  <span className="text-slate-500">
                    {" "}
                    · {formatTanggal(agendaBerikutnya.tanggalMulai)}
                  </span>
                </p>
              ) : (
                <p className="mt-1.5 text-sm text-slate-500">Belum ada agenda.</p>
              )}
              <Link
                href="/kalender"
                className="mt-2 inline-block text-sm font-semibold text-emerald-800 underline decoration-amber-400 decoration-2 underline-offset-4 transition hover:text-emerald-950 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                Buka kalender akademik
              </Link>
            </div>
          </Card>
        </div>
      </div>

      {!tahunAktif ? (
        <p className="animate-naik mt-6 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-amber-50/50 px-4 py-3 text-sm text-amber-900 shadow-sm">
          Tahun ajaran aktif belum diatur. Buka menu Tahun Ajaran untuk
          menambah dan mengaktifkannya.
        </p>
      ) : null}
    </>
  );
}
