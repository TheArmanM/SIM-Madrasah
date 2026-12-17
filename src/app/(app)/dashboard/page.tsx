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
import { getSession, requireTenant } from "@/lib/auth";
import { labelRoleTema } from "@/lib/tema-tenant";
import { temaSatuanTenant } from "@/lib/tema-server";
import { getSemesterAktif, getTahunAjaranAktif } from "@/lib/konteks";
import { formatRupiah } from "@/lib/keuangan";
import { fiturAktifTenant } from "@/lib/fitur";
import {
  Card,
  ErrorBanner,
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
          <p className="mt-1 text-3xl font-extrabold leading-none tracking-[-0.035em] tabular-nums text-emerald-950 sm:text-4xl">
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
    <section className="animate-naik relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-800 via-emerald-950 to-emerald-950 px-5 py-6 text-white sm:px-8 sm:py-7 shadow-xl shadow-emerald-950/25 sm:px-8">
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
        <h1 className="mt-3 text-[28px] font-bold leading-[1.16] tracking-[-0.03em] sm:text-4xl">
          {judul}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-emerald-100/85">
          {teks}
        </p>
      </div>
    </section>
  );
}


function KartuKeputusan({
  label,
  nilai,
  detail,
  href,
  aksi,
  perluTindakan,
}: {
  label: string;
  nilai: string;
  detail: string;
  href: string;
  aksi: string;
  perluTindakan: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col rounded-2xl border bg-white p-4 shadow-[0_2px_16px_-6px_rgba(2,44,34,0.14)] sm:p-5 ${
        perluTindakan ? "border-amber-300" : "border-emerald-900/[0.07]"
      }`}
    >
      <p className="text-[13px] font-medium text-slate-500 sm:text-sm">{label}</p>
      <p className="mt-1 break-words text-2xl font-extrabold leading-tight tracking-[-0.03em] tabular-nums text-emerald-950 sm:text-3xl">
        {nilai}
      </p>
      <p className="mt-1.5 flex-1 break-words text-sm leading-relaxed text-slate-600">
        {detail}
      </p>
      <Link
        href={href}
        className="mt-3 inline-flex min-h-10 items-center self-start rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-100 transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
      >
        {aksi} →
      </Link>
    </div>
  );
}

interface LangkahOnboarding {
  judul: string;
  detail: string;
  href?: string;
  selesai: boolean | null; // null = langkah berkala/manual, bukan status data
}

function ChecklistOnboarding({ langkah }: { langkah: LangkahOnboarding[] }) {
  return (
    <section className="animate-naik mt-6 rounded-2xl border border-emerald-900/[0.07] bg-white p-4 shadow-[0_2px_16px_-6px_rgba(2,44,34,0.14)] sm:p-5">
      <h2 className="text-base font-bold tracking-[-0.015em] text-emerald-950 sm:text-lg">
        Checklist Onboarding &amp; SOP Singkat
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Urutan menyiapkan tenant baru. Tanda ✓ berarti datanya sudah terdeteksi
        di sistem; langkah berkala tetap perlu dilakukan manual.
      </p>
      <ol className="mt-4 space-y-3">
        {langkah.map((l, i) => (
          <li key={l.judul} className="flex min-w-0 gap-3">
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                l.selesai
                  ? "bg-emerald-700 text-white"
                  : "bg-amber-100 text-amber-800 ring-1 ring-amber-200"
              }`}
            >
              {l.selesai ? "✓" : i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                {l.href ? (
                  <Link
                    href={l.href}
                    className="underline decoration-amber-400 decoration-2 underline-offset-4 transition hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-emerald-700"
                  >
                    {l.judul}
                  </Link>
                ) : (
                  l.judul
                )}
                {l.selesai === false ? (
                  <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                    Belum
                  </span>
                ) : null}
              </p>
              <p className="break-words text-sm leading-relaxed text-slate-600">
                {l.detail}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950">
        <strong>Backup &amp; reset, apa adanya:</strong> backup otomatis
        terjadwal <strong>belum tersedia</strong> — jangan mengandalkannya.
        Unduh ekspor data tenant secara berkala dari Privasi &amp; Data dan
        simpan di tempat aman milik sekolah/madrasah. Lupa kata sandi staf,
        siswa, atau wali: Admin meresetnya lewat menu Pengguna; bila Admin
        sendiri terkunci, hubungi Operator Platform untuk verifikasi dan
        bantuan pemulihan. Kata sandi tidak pernah dikirim lewat chat.
      </div>
    </section>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const mentah = await getSession();
  if (!mentah) redirect("/login");
  if (!mentah.madrasahId) {
    // Operator tanpa izin bantuan hanya ke konsol operator; akun tanpa
    // keanggotaan aktif tidak melihat data tenant apa pun.
    redirect(mentah.isOperator ? "/operator" : "/langganan-nonaktif");
  }
  const session = await requireTenant();
  const { tema, satuan } = await temaSatuanTenant(session.madrasahId);
  if (session.role === "SISWA" || session.role === "WALI_MURID") {
    redirect("/portal");
  }
  const { error } = await searchParams;
  const banner =
    error === "akses-ditolak"
      ? "Anda tidak memiliki akses ke halaman tersebut."
      : error;

  // Dashboard tenant: semua hitungan terfilter madrasahId dari sesi tervalidasi.
  const madrasahId = session.madrasahId;
  const tanggalStr = tanggalHariIni();
  const tanggal = parseTanggal(tanggalStr)!;
  const [siswa, guru, rombel, mapel, tahunAktif, semesterAktif, absensiHariIni, agendaBerikutnya] =
    await Promise.all([
      prisma.siswa.count({
        where: { madrasahId, deletedAt: null, status: "AKTIF" },
      }),
      prisma.guru.count({
        where: { madrasahId, deletedAt: null, isAktif: true },
      }),
      prisma.rombel.count({ where: { madrasahId, deletedAt: null } }),
      prisma.mataPelajaran.count({ where: { madrasahId, deletedAt: null } }),
      getTahunAjaranAktif(madrasahId),
      getSemesterAktif(madrasahId),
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

  // Guru melihat jadwal mengajarnya sendiri; role lain ringkasan tenant.
  const guruSaya =
    session.role === "GURU"
      ? await prisma.guru.findFirst({
          where: { madrasahId, userId: session.userId, deletedAt: null },
          select: { id: true },
        })
      : null;
  const jadwalHariIni =
    tahunAktif && semesterAktif
      ? await prisma.jadwalPelajaran.findMany({
          where: {
            madrasahId,
            tahunAjaranId: tahunAktif.id,
            semesterId: semesterAktif.id,
            hari: hariDariTanggal(tanggalStr),
            ...(guruSaya ? { guruId: guruSaya.id } : {}),
          },
          orderBy: { jamMulaiMenit: "asc" },
          take: session.role === "GURU" ? 12 : 8,
          include: { rombel: true, mataPelajaran: true, guru: true, ruang: true },
        })
      : [];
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

  const bolehMaster =
    session.role === "ADMIN_MADRASAH" || session.role === "TATA_USAHA";
  const kartu = [
    {
      label: "Siswa Aktif",
      nilai: siswa,
      jenis: "siswa",
      href: bolehMaster ? "/master/siswa" : undefined,
    },
    {
      label: "Guru Aktif",
      nilai: guru,
      jenis: "guru",
      href: bolehMaster ? "/master/guru" : undefined,
    },
    {
      label: "Rombel",
      nilai: rombel,
      jenis: "rombel",
      href: bolehMaster ? "/master/jenjang" : undefined,
    },
    {
      label: "Mata Pelajaran",
      nilai: mapel,
      jenis: "mapel",
      href:
        session.role === "ADMIN_MADRASAH"
          ? "/master/mata-pelajaran"
          : undefined,
    },
  ];


  // ---------- Dashboard Keputusan (Kepala) ----------
  const isKepala = session.role === "KEPALA_MADRASAH";
  const keputusan: {
    label: string;
    nilai: string;
    detail: string;
    href: string;
    aksi: string;
    perluTindakan: boolean;
  }[] = [];
  if (isKepala) {
    const fiturAktif = await fiturAktifTenant(madrasahId);
    const awalPeriodeAlpa =
      tahunAktif?.tanggalMulai ??
      new Date(tanggal.getTime() - 29 * 24 * 60 * 60 * 1000);
    const [
      pembayaranMenunggu,
      ppdbPerStatus,
      alpaPerSiswa,
      tagihanBelumLunas,
      rombelTahunAktif,
      absensiTercatatHariIni,
      komponenSemester,
      landingMenunggu,
    ] = await Promise.all([
      prisma.pengajuanPembayaran.aggregate({
        where: { madrasahId, status: "MENUNGGU" },
        _count: { _all: true },
        _sum: { nominal: true },
      }),
      prisma.pendaftarPPDB.groupBy({
        by: ["status"],
        where: { madrasahId, status: { in: ["TERDAFTAR", "VERIFIKASI"] } },
        _count: { _all: true },
      }),
      prisma.absensiSiswa.groupBy({
        by: ["siswaId"],
        where: {
          madrasahId,
          status: "ALPA",
          tanggal: { gte: awalPeriodeAlpa, lte: tanggal },
        },
        _count: { _all: true },
      }),
      prisma.tagihan.findMany({
        where: {
          madrasahId,
          status: { in: ["BELUM_LUNAS", "SEBAGIAN"] },
          ...(tahunAktif ? { tahunAjaranId: tahunAktif.id } : {}),
        },
        select: {
          nominal: true,
          diskon: true,
          siswaId: true,
          siswa: { select: { nama: true } },
          pembayaran: {
            where: { voidedAt: null },
            select: { jumlah: true },
          },
        },
      }),
      tahunAktif
        ? prisma.rombel.findMany({
            where: { madrasahId, tahunAjaranId: tahunAktif.id, deletedAt: null },
            orderBy: { nama: "asc" },
            select: {
              id: true,
              nama: true,
              penempatanSiswa: {
                where: { siswa: { status: "AKTIF", deletedAt: null } },
                select: { siswaId: true },
              },
            },
          })
        : Promise.resolve([]),
      prisma.absensiSiswa.findMany({
        where: { madrasahId, tanggal },
        select: { siswaId: true },
      }),
      semesterAktif
        ? prisma.komponenNilai.findMany({
            where: { madrasahId, semesterId: semesterAktif.id },
            orderBy: { createdAt: "asc" },
            select: {
              nama: true,
              rombel: { select: { nama: true } },
              mataPelajaran: { select: { nama: true } },
              _count: { select: { nilaiSiswa: true } },
            },
          })
        : Promise.resolve([]),
      fiturAktif.has("LANDING_PAGE_MADRASAH")
        ? prisma.landingMadrasah.findFirst({
            where: { madrasahId, status: "MENUNGGU_PERSETUJUAN" },
            select: { diajukanAt: true },
          })
        : Promise.resolve(null),
    ]);

    const jumlahPembayaranMenunggu = pembayaranMenunggu._count._all;
    keputusan.push({
      label: "Pembayaran Menunggu Persetujuan",
      nilai: String(jumlahPembayaranMenunggu),
      detail:
        jumlahPembayaranMenunggu > 0
          ? `Total ${formatRupiah(pembayaranMenunggu._sum.nominal ?? 0)} dari pengajuan siswa/wali belum ditinjau Bendahara/Admin/Kepala.`
          : "Tidak ada pengajuan pembayaran yang menunggu ditinjau.",
      href: fiturAktif.has("PAYMENT_GATEWAY_SPP")
        ? "/keuangan/pembayaran-demo"
        : "/keuangan/pembayaran",
      aksi: "Tinjau pembayaran",
      perluTindakan: jumlahPembayaranMenunggu > 0,
    });

    const ppdbTerdaftar =
      ppdbPerStatus.find((x) => x.status === "TERDAFTAR")?._count._all ?? 0;
    const ppdbVerifikasi =
      ppdbPerStatus.find((x) => x.status === "VERIFIKASI")?._count._all ?? 0;
    keputusan.push({
      label: "PPDB Menunggu Verifikasi",
      nilai: String(ppdbTerdaftar + ppdbVerifikasi),
      detail: `${ppdbTerdaftar} pendaftar baru belum diverifikasi, ${ppdbVerifikasi} sedang dalam proses verifikasi.`,
      href: "/ppdb",
      aksi: "Buka PPDB",
      perluTindakan: ppdbTerdaftar + ppdbVerifikasi > 0,
    });

    const alpaBerulang = alpaPerSiswa
      .filter((x) => x._count._all >= 2)
      .sort((a, b) => b._count._all - a._count._all);
    const namaAlpa =
      alpaBerulang.length > 0
        ? await prisma.siswa.findMany({
            where: {
              madrasahId,
              id: { in: alpaBerulang.slice(0, 5).map((x) => x.siswaId) },
            },
            select: { id: true, nama: true },
          })
        : [];
    const namaAlpaById = new Map(namaAlpa.map((x) => [x.id, x.nama]));
    keputusan.push({
      label: "Siswa Alpa Berulang (≥2×)",
      nilai: String(alpaBerulang.length),
      detail:
        alpaBerulang.length > 0
          ? `${tahunAktif?.tanggalMulai ? `Sejak awal tahun ajaran ${tahunAktif.nama}` : "30 hari terakhir"}: ${alpaBerulang
              .slice(0, 5)
              .map(
                (x) =>
                  `${namaAlpaById.get(x.siswaId) ?? "Siswa"} (${x._count._all}×)`,
              )
              .join(", ")}${alpaBerulang.length > 5 ? ", …" : ""}. Pertimbangkan tindak lanjut wali kelas/BK.`
          : `Tidak ada siswa alpa 2 kali atau lebih ${tahunAktif?.tanggalMulai ? `sejak awal tahun ajaran ${tahunAktif.nama}` : "dalam 30 hari terakhir"}.`,
      href: "/absensi/siswa",
      aksi: "Lihat absensi",
      perluTindakan: alpaBerulang.length > 0,
    });

    const tunggakanPerSiswa = new Map<string, { nama: string; sisa: number }>();
    let totalTunggakan = 0;
    for (const t of tagihanBelumLunas) {
      const terbayar = t.pembayaran.reduce((n, x) => n + x.jumlah, 0);
      const sisa = Math.max(0, t.nominal - t.diskon - terbayar);
      if (sisa <= 0) continue;
      totalTunggakan += sisa;
      const lama = tunggakanPerSiswa.get(t.siswaId);
      tunggakanPerSiswa.set(t.siswaId, {
        nama: t.siswa.nama,
        sisa: (lama?.sisa ?? 0) + sisa,
      });
    }
    const tunggakanTerbesar = [...tunggakanPerSiswa.values()].sort(
      (a, b) => b.sisa - a.sisa,
    )[0];
    keputusan.push({
      label: "Tunggakan Terbesar",
      nilai: tunggakanTerbesar ? formatRupiah(tunggakanTerbesar.sisa) : "Rp0",
      detail: tunggakanTerbesar
        ? `${tunggakanTerbesar.nama} — total tunggakan ${formatRupiah(totalTunggakan)} dari ${tunggakanPerSiswa.size} siswa${tahunAktif ? ` pada tahun ajaran ${tahunAktif.nama}` : ""}.`
        : "Tidak ada tagihan belum lunas. Semua tagihan tercatat lunas.",
      href: "/keuangan/tagihan",
      aksi: "Lihat tagihan",
      perluTindakan: totalTunggakan > 0,
    });

    const tercatatHariIni = new Set(absensiTercatatHariIni.map((x) => x.siswaId));
    const rombelBerisi = rombelTahunAktif.filter(
      (r) => r.penempatanSiswa.length > 0,
    );
    const belumAbsensi = rombelBerisi.filter(
      (r) => !r.penempatanSiswa.some((x) => tercatatHariIni.has(x.siswaId)),
    );
    const sebagianAbsensi = rombelBerisi.filter((r) => {
      const tercatat = r.penempatanSiswa.filter((x) =>
        tercatatHariIni.has(x.siswaId),
      ).length;
      return tercatat > 0 && tercatat < r.penempatanSiswa.length;
    });
    keputusan.push({
      label: "Kelas Belum Absensi Hari Ini",
      nilai: tahunAktif ? `${belumAbsensi.length} kelas` : "—",
      detail: !tahunAktif
        ? "Tahun ajaran aktif belum diatur, jadi kelas hari ini belum dapat dipantau."
        : belumAbsensi.length > 0
          ? `${belumAbsensi.map((r) => r.nama).slice(0, 8).join(", ")}${belumAbsensi.length > 8 ? ", …" : ""} belum tercatat sama sekali dari ${rombelBerisi.length} rombel berisi${sebagianAbsensi.length > 0 ? `; ${sebagianAbsensi.length} rombel baru tercatat sebagian` : ""}.`
          : `Semua ${rombelBerisi.length} rombel berisi sudah tercatat absensinya hari ini${sebagianAbsensi.length > 0 ? ` (${sebagianAbsensi.length} masih sebagian)` : ""}.`,
      href: "/absensi/siswa",
      aksi: "Pantau absensi",
      perluTindakan: belumAbsensi.length > 0,
    });

    const komponenBelumNilai = komponenSemester.filter(
      (k) => k._count.nilaiSiswa === 0,
    );
    const kelasBelumNilai = new Set(
      komponenBelumNilai.map((k) => k.rombel.nama),
    );
    keputusan.push({
      label: "Komponen Belum Ada Nilai",
      nilai: semesterAktif ? String(komponenBelumNilai.length) : "—",
      detail: !semesterAktif
        ? "Semester aktif belum diatur, jadi kelengkapan nilai belum dapat dipantau."
        : komponenBelumNilai.length > 0
          ? `${kelasBelumNilai.size} kelas terdampak, mis. ${komponenBelumNilai
              .slice(0, 3)
              .map((k) => `${k.nama} (${k.mataPelajaran.nama}, ${k.rombel.nama})`)
              .join("; ")}.`
          : `Semua ${komponenSemester.length} komponen nilai semester ini sudah memiliki nilai siswa.`,
      href: "/nilai",
      aksi: "Lihat penilaian",
      perluTindakan: komponenBelumNilai.length > 0,
    });

    if (fiturAktif.has("LANDING_PAGE_MADRASAH")) {
      keputusan.push({
        label: "Landing Page Menunggu Persetujuan",
        nilai: landingMenunggu ? "1" : "0",
        detail: landingMenunggu
          ? `Diajukan Admin${landingMenunggu.diajukanAt ? ` pada ${formatTanggal(landingMenunggu.diajukanAt)}` : ""}; belum terbit sebelum Anda menyetujui.`
          : "Tidak ada pengajuan landing page yang menunggu persetujuan Anda.",
        href: "/landing",
        aksi: landingMenunggu ? "Tinjau & setujui" : "Lihat landing page",
        perluTindakan: Boolean(landingMenunggu),
      });
    }
  }

  // ---------- Checklist onboarding (Admin) ----------
  let langkahOnboarding: LangkahOnboarding[] | null = null;
  if (session.role === "ADMIN_MADRASAH") {
    const [jenisTagihanAktif, akunPortal, penempatanAktif] = await Promise.all([
      prisma.jenisTagihan.count({
        where: { madrasahId, isAktif: true, deletedAt: null },
      }),
      prisma.membership.count({
        where: {
          madrasahId,
          isAktif: true,
          role: { in: ["SISWA", "WALI_MURID"] },
        },
      }),
      tahunAktif
        ? prisma.penempatanSiswa.count({
            where: { madrasahId, tahunAjaranId: tahunAktif.id },
          })
        : Promise.resolve(0),
    ]);
    langkahOnboarding = [
      {
        judul: "Tahun ajaran & semester aktif",
        detail:
          "Atur dan aktifkan tahun ajaran beserta semester berjalan; jadwal, absensi, nilai, dan tagihan mengikuti konteks ini.",
        href: "/master/tahun-ajaran",
        selesai: Boolean(tahunAktif && semesterAktif),
      },
      {
        judul: "Impor data awal",
        detail:
          "Impor guru, siswa, dan data awal dari berkas lewat Impor Data, atau input manual bila jumlahnya sedikit. Periksa hasil impor sebelum lanjut.",
        href: "/impor-data",
        selesai: guru > 0 && siswa > 0,
      },
      {
        judul: "Kelas, rombel & penempatan siswa",
        detail:
          "Susun tingkat dan rombel pada jenjang aktif, tetapkan wali kelas, lalu tempatkan setiap siswa aktif ke rombelnya.",
        href: "/master/jenjang",
        selesai: rombel > 0 && penempatanAktif > 0,
      },
      {
        judul: "Jenis tagihan SPP & tagihan",
        detail:
          "Buat jenis tagihan (mis. SPP bulanan), lalu terbitkan tagihan per siswa/kelas agar pembayaran dan tunggakan terpantau.",
        href: "/keuangan",
        selesai: jenisTagihanAktif > 0,
      },
      {
        judul: "Akun pengguna & portal siswa/wali",
        detail:
          "Buat akun staf/guru seperlunya (role khusus seperti Bendahara/Pustakawan hanya bila memang ada petugasnya) dan tautkan akun portal siswa/wali ke datanya.",
        href: "/pengguna",
        selesai: akunPortal > 0,
      },
      {
        judul: "Ekspor tenant berkala (backup manual)",
        detail:
          "Unduh ekspor seluruh data tenant dari Privasi & Data secara berkala (mis. tiap akhir bulan/semester) dan simpan di tempat aman milik sekolah/madrasah.",
        href: "/privasi-data",
        selesai: null,
      },
    ];
  }

  return (
    <>
      <Sapaan
        lencana={`${session.madrasahNama ?? "Sekolah/Madrasah"}${tahunAktif ? ` · ${tahunAktif.nama}` : ""}${semesterAktif ? ` · Semester ${semesterAktif.tipe === "GANJIL" ? "Ganjil" : "Genap"}` : ""}`}
        judul={
          isKepala
            ? "Dashboard Keputusan"
            : `Selamat datang, ${session.nama}`
        }
        teks={
          isKepala
            ? `Selamat datang, ${session.nama}. Hal-hal yang menunggu keputusan dan tindak lanjut Anda di ${satuan} ini, lalu ringkasan hari ini. Tahun ajaran aktif: ${tahunAktif?.nama ?? "belum diatur"}${semesterAktif ? `, semester ${semesterAktif.tipe === "GANJIL" ? "Ganjil" : "Genap"}` : ""}.`
            : `Anda masuk sebagai ${session.role ? labelRoleTema(session.role, tema) : "pengguna"}. Tahun ajaran aktif: ${tahunAktif?.nama ?? "belum diatur"}${semesterAktif ? `, semester ${semesterAktif.tipe === "GANJIL" ? "Ganjil" : "Genap"}` : ""}. Berikut ringkasan ${satuan} hari ini.`
        }
      />
      <ErrorBanner message={banner} />
      {isKepala ? (
        <section aria-label="Perlu keputusan dan tindak lanjut" className="mb-6">
          <h2 className="mb-3 text-base font-bold tracking-[-0.015em] text-emerald-950 sm:text-lg">
            Perlu Keputusan &amp; Tindak Lanjut
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            {keputusan.map((k) => (
              <KartuKeputusan key={k.label} {...k} />
            ))}
          </div>
        </section>
      ) : null}
      {session.role === "GURU" ? (
        <section className="animate-naik mb-6 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/[0.07] bg-white p-4 shadow-[0_2px_16px_-6px_rgba(2,44,34,0.14)] sm:p-5">
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-[-0.015em] text-emerald-950 sm:text-lg">
              Kelas Saya Hari Ini
            </h2>
            <p className="mt-1 break-words text-sm text-slate-600">
              {jadwalHariIni.length > 0
                ? `${jadwalHariIni.length} jadwal mengajar hari ini${guruSaya ? "" : " (akun belum tertaut data guru, menampilkan jadwal tenant)"}: ${jadwalHariIni
                    .slice(0, 3)
                    .map(
                      (j) =>
                        `${menitKeJam(j.jamMulaiMenit)} ${j.mataPelajaran.nama} · ${j.rombel.nama}`,
                    )
                    .join("; ")}${jadwalHariIni.length > 3 ? "; …" : ""}.`
                : "Tidak ada jadwal mengajar Anda hari ini."}
            </p>
          </div>
          <Link
            href="/kelas-saya"
            className="inline-flex min-h-11 shrink-0 items-center rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-900 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-900/20 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Buka Kelas Saya
          </Link>
        </section>
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {kartu.map((k, i) => (
          <KartuStatistik key={k.label} {...k} jeda={i * 80} />
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <div className="animate-naik lg:col-span-3" style={{ animationDelay: "320ms" }}>
          <Card className="h-full">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold leading-6 tracking-[-0.015em] text-emerald-950 sm:text-lg">
                {session.role === "GURU"
                  ? "Jadwal Mengajar Saya Hari Ini"
                  : "Jadwal Hari Ini"}
              </h2>
              {session.role === "BENDAHARA" ||
              session.role === "PUSTAKAWAN" ? null : (
              <Link
                href="/jadwal"
                className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-100 transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                Lihat jadwal
              </Link>
              )}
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
              <h2 className="text-base font-bold leading-6 tracking-[-0.015em] text-emerald-950 sm:text-lg">
                Kehadiran Hari Ini
              </h2>
              {session.role === "BENDAHARA" ||
              session.role === "PUSTAKAWAN" ? null : (
                <Link
                  href="/absensi/siswa"
                  className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-100 transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  {isKepala ? "Lihat absensi" : "Isi absensi"}
                </Link>
              )}
            </div>
            {totalAbsensi === 0 ? (
              <p className="rounded-2xl bg-amber-50/70 px-4 py-6 text-center text-sm text-amber-900">
                Absensi siswa hari ini belum diisi.
              </p>
            ) : (
              <>
                <div className="flex items-end justify-between">
                  <p className="text-sm text-slate-600">
                    <span className="text-3xl font-extrabold leading-none tracking-[-0.035em] tabular-nums text-emerald-950">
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

      {langkahOnboarding ? (
        <ChecklistOnboarding langkah={langkahOnboarding} />
      ) : null}

      {!tahunAktif ? (
        <p className="animate-naik mt-6 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-amber-50/50 px-4 py-3 text-sm text-amber-900 shadow-sm">
          Tahun ajaran aktif belum diatur.{" "}
          {session.role === "ADMIN_MADRASAH"
            ? "Buka menu Pengaturan → Tahun Ajaran untuk menambah dan mengaktifkannya."
            : `Minta Admin ${tema === "madrasah" ? "Madrasah" : "Sekolah"} mengaturnya di menu Tahun Ajaran.`}
        </p>
      ) : null}
    </>
  );
}
