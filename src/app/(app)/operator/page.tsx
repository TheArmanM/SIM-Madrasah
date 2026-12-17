import { prisma } from "@/lib/prisma";
import { requireOperator, STATUS_LANGGANAN_LABEL } from "@/lib/auth";
import { formatTanggal } from "@/lib/kegiatan";
import { cookies } from "next/headers";
import {
  hapusTenantPermanen,
  masukTenantBantuan,
  tambahMadrasahOperator,
  ubahJenjangMadrasah,
  ubahFiturMadrasah,
  ubahStatusLangganan,
} from "@/app/actions/hybrid";
import { FITUR_INTI, KATALOG_FITUR_TAMBAHAN } from "@/lib/fitur";
import {
  STATUS_DOMAIN_LABEL,
  namaRecordTxt,
} from "@/lib/domain-khusus";
import {
  catatDomainKhususOperator,
  nonaktifkanDomainOperator,
  periksaDnsDomainOperator,
  tolakDomainOperator,
  verifikasiDomainOperator,
} from "@/app/actions/domain-khusus";
import { JENJANG_STANDAR } from "@/lib/jenjang";
import {
  buttonClass,
  Card,
  Field,
  ErrorBanner,
  inputClass,
  PageTitle,
  StatusBadge,
  SuccessBanner,
} from "@/components/ui";
import { SalinTautanPPDB } from "@/components/salin-tautan";

/**
 * Konsol Operator Platform. Operator hanya melihat daftar tenant dan
 * agregat operasional — bukan isi data sekolah/madrasah. Masuk ke tenant
 * hanya lewat izin bantuan sementara yang diberikan sekolah/madrasah.
 */
export default async function OperatorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireOperator();
  const { error, sukses } = await searchParams;
  const sekarang = new Date();

  const [madrasahList, totalPengguna, izinAktif] = await Promise.all([
    prisma.madrasah.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: "desc" },
      include: {
        fiturTambahan: { where: { isAktif: true }, select: { kode: true } },
        domainKhusus: {
          orderBy: { createdAt: "desc" },
          include: {
            diajukanOleh: { select: { nama: true } },
            ditinjauOleh: { select: { nama: true } },
          },
        },
        jenjang: {
          where: { deletedAt: null },
          orderBy: { urutan: "asc" },
          select: { kode: true, isAktif: true },
        },
        _count: {
          select: {
            memberships: true,
            siswa: { where: { deletedAt: null, status: "AKTIF" } },
            guru: { where: { deletedAt: null, isAktif: true } },
            rombel: { where: { deletedAt: null } },
            pendaftarPPDB: true,
          },
        },
      },
    }),
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.izinAksesBantuan.findMany({
      where: {
        operatorUserId: session.userId,
        dicabutAt: null,
        mulaiAt: { lte: sekarang },
        berakhirAt: { gt: sekarang },
      },
      include: { madrasah: { select: { nama: true, slug: true } } },
      orderBy: { berakhirAt: "asc" },
    }),
  ]);

  const totalSiswa = madrasahList.reduce((n, m) => n + m._count.siswa, 0);
  const cookieStore = await cookies();
  let undanganFlash: { madrasah: string; email: string; tautan: string } | null =
    null;
  try {
    const mentah = cookieStore.get("sim_undangan_admin")?.value;
    if (mentah) undanganFlash = JSON.parse(mentah);
  } catch {
    undanganFlash = null;
  }
  const kartu = [
    { label: "Sekolah/Madrasah Terdaftar", nilai: madrasahList.length },
    {
      label: "Langganan Aktif/Uji Coba",
      nilai: madrasahList.filter((m) => m.statusLangganan !== "NONAKTIF").length,
    },
    { label: "Total Siswa Aktif", nilai: totalSiswa },
    { label: "Total Pengguna", nilai: totalPengguna },
  ];

  return (
    <>
      <PageTitle
        title="Operator Platform"
        description="Daftar sekolah/madrasah dan status langganan. Isi data sekolah/madrasah tidak dapat dibuka operator kecuali sekolah/madrasah memberi izin bantuan sementara."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      {undanganFlash ? (
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="font-semibold">
            Tautan undangan admin {undanganFlash.madrasah} untuk{" "}
            {undanganFlash.email} (tampil sekali, berlaku 7 hari):
          </p>
          <code className="mt-1 block break-all rounded bg-white px-2 py-1 font-mono text-xs">
            {undanganFlash.tautan}
          </code>
          <p className="mt-1 text-xs">
            Tambahkan alamat situs di depan tautan ini, lalu kirim ke admin
            sekolah/madrasah. Admin mengatur kata sandinya sendiri.
          </p>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {kartu.map((k) => (
          <Card key={k.label}>
            <p className="text-sm text-slate-600">{k.label}</p>
            <p className="mt-1 text-3xl font-bold text-emerald-900 tabular-nums">{k.nilai}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6">
        <Card>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold text-emerald-950">Daftar Sekolah/Madrasah</h2>
            <p className="text-xs text-slate-500">
              {madrasahList.length} sekolah/madrasah · ketuk Kelola untuk status,
              jenjang, dan fitur tambahan
            </p>
          </div>

          {/* Kepala kolom hanya desktop; di HP tiap tenant jadi kartu ringkas. */}
          <div
            aria-hidden="true"
            className="hidden items-center gap-3 rounded-t-xl bg-emerald-50/95 px-3 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-900 lg:grid lg:grid-cols-[minmax(210px,1.6fr)_92px_84px_72px_72px_118px_104px_92px]"
          >
            <span>Sekolah/Madrasah</span>
            <span>Jenjang</span>
            <span>Pengguna</span>
            <span>Siswa</span>
            <span>Guru</span>
            <span>Terdaftar</span>
            <span>Status</span>
            <span className="text-right">Aksi</span>
          </div>

          {madrasahList.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Belum ada sekolah/madrasah terdaftar.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 lg:divide-y-0">
              {madrasahList.map((m) => {
                const jenjangAktif = m.jenjang
                  .filter((j) => j.isAktif)
                  .map((j) => j.kode);
                const jenjangTampil = m.jenjangDikonfirmasi
                  ? jenjangAktif
                  : m.jenjangDiminta;
                return (
                  <li
                    key={m.id}
                    className="relative py-3 first:pt-1 lg:border-b lg:border-slate-100 lg:px-3 lg:py-2.5 lg:transition-colors lg:hover:bg-emerald-50/50"
                  >
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 pr-24 sm:pr-28 lg:grid-cols-[minmax(210px,1.6fr)_92px_84px_72px_72px_118px_104px_92px] lg:items-center lg:pr-0">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-emerald-950">
                          {m.nama}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                          <code className="select-text break-all font-mono">
                            /ppdb/{m.slug}
                          </code>
                          <SalinTautanPPDB slug={m.slug} />
                          {m.npsn ? <span>NPSN {m.npsn}</span> : null}
                        </p>
                        {m.hapusDimintaAt && m.hapusTerjadwalAt ? (
                          <p className="mt-1 text-xs font-semibold text-red-700">
                            Penghapusan diminta; tenggang sampai{" "}
                            {formatTanggal(m.hapusTerjadwalAt)}.
                          </p>
                        ) : null}
                      </div>

                      {/* Ringkasan HP: satu baris meta, tanpa geser horizontal. */}
                      <p className="col-span-2 text-xs leading-5 text-slate-600 lg:hidden">
                        <span className="font-semibold text-emerald-900">
                          {jenjangTampil.length > 0
                            ? jenjangTampil.join(", ")
                            : "Jenjang belum diatur"}
                        </span>
                        {!m.jenjangDikonfirmasi ? (
                          <span className="font-semibold text-amber-700">
                            {" "}
                            (belum dikonfirmasi)
                          </span>
                        ) : null}{" "}
                        · {m._count.memberships} pengguna · {m._count.siswa}{" "}
                        siswa · {m._count.guru} guru · {m._count.rombel}{" "}
                        rombel · {m._count.pendaftarPPDB} pendaftar PPDB ·{" "}
                        <StatusBadge>
                          {STATUS_LANGGANAN_LABEL[m.statusLangganan]}
                        </StatusBadge>
                      </p>

                      <p className="hidden text-sm font-medium text-slate-800 lg:block">
                        {jenjangTampil.length > 0
                          ? jenjangTampil.join(", ")
                          : "—"}
                        {!m.jenjangDikonfirmasi ? (
                          <span className="block text-[11px] font-semibold text-amber-700">
                            belum dikonfirmasi
                          </span>
                        ) : null}
                      </p>
                      <p className="hidden text-sm tabular-nums text-slate-800 lg:block">
                        {m._count.memberships}
                      </p>
                      <p className="hidden text-sm tabular-nums text-slate-800 lg:block">
                        {m._count.siswa}
                      </p>
                      <p className="hidden text-sm tabular-nums text-slate-800 lg:block">
                        {m._count.guru}
                      </p>
                      <p className="hidden text-sm text-slate-600 lg:block">
                        {formatTanggal(m.createdAt)}
                      </p>
                      <p className="hidden lg:block">
                        <StatusBadge>
                          {STATUS_LANGGANAN_LABEL[m.statusLangganan]}
                        </StatusBadge>
                      </p>
                      <span aria-hidden="true" className="hidden lg:block" />
                    </div>

                    <details className="group">
                      <summary className="absolute right-0 top-3 flex min-h-10 w-20 cursor-pointer list-none items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50/70 px-2 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-600 sm:w-24 lg:right-3 lg:top-1/2 lg:-translate-y-1/2 group-open:lg:top-3 group-open:lg:translate-y-0 [&::-webkit-details-marker]:hidden">
                        Kelola
                        <span
                          aria-hidden="true"
                          className="ml-1 text-[10px] transition-transform group-open:rotate-180"
                        >
                          ▾
                        </span>
                      </summary>

                      <div className="mt-3 grid gap-4 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3 sm:p-4 md:grid-cols-3">
                        <form action={ubahStatusLangganan} className="space-y-2">
                          <input type="hidden" name="madrasahId" value={m.id} />
                          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                            Status Langganan
                          </p>
                          <div className="flex items-center gap-2">
                            <select
                              name="status"
                              defaultValue={m.statusLangganan}
                              className={`${inputClass} !w-auto flex-1 py-1.5 text-sm`}
                              aria-label={`Status langganan ${m.nama}`}
                            >
                              <option value="UJI_COBA">Uji Coba</option>
                              <option value="AKTIF">Aktif</option>
                              <option value="NONAKTIF">Nonaktif</option>
                            </select>
                            <button
                              type="submit"
                              className="min-h-10 shrink-0 rounded-lg bg-emerald-800 px-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
                            >
                              Simpan
                            </button>
                          </div>
                          <p className="text-xs leading-5 text-slate-500">
                            Rombel {m._count.rombel} · Pendaftar PPDB{" "}
                            {m._count.pendaftarPPDB} · Terdaftar{" "}
                            {formatTanggal(m.createdAt)}
                          </p>
                        </form>

                        <form action={ubahJenjangMadrasah} className="space-y-2">
                          <input type="hidden" name="madrasahId" value={m.id} />
                          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                            Jenjang Aktif
                            {!m.jenjangDikonfirmasi ? (
                              <span className="ml-1 normal-case tracking-normal text-amber-700">
                                (pengajuan pendaftaran, belum dikonfirmasi)
                              </span>
                            ) : null}
                          </p>
                          <div className="flex flex-wrap gap-x-3 gap-y-2">
                            {JENJANG_STANDAR.map((j) => (
                              <label
                                key={j.kode}
                                className="flex min-h-8 items-center gap-1.5 text-sm text-slate-700"
                              >
                                <input
                                  name="jenjang"
                                  type="checkbox"
                                  value={j.kode}
                                  className="h-4 w-4 accent-emerald-700"
                                  defaultChecked={
                                    m.jenjangDikonfirmasi
                                      ? jenjangAktif.includes(j.kode)
                                      : m.jenjangDiminta.includes(j.kode)
                                  }
                                />
                                {j.kode}
                              </label>
                            ))}
                          </div>
                          <button
                            type="submit"
                            className="min-h-10 rounded-lg bg-emerald-800 px-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
                          >
                            {m.jenjangDikonfirmasi
                              ? "Simpan Jenjang"
                              : "Konfirmasi Jenjang"}
                          </button>
                        </form>

                        <div className="space-y-1.5">
                          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                            Fitur Tambahan
                          </p>
                          {KATALOG_FITUR_TAMBAHAN.map((f) => {
                            const aktif = m.fiturTambahan.some(
                              (x) => x.kode === f.kode,
                            );
                            return (
                              <form
                                key={f.kode}
                                action={ubahFiturMadrasah}
                                className="flex items-center justify-between gap-2 text-sm"
                              >
                                <input type="hidden" name="madrasahId" value={m.id} />
                                <input type="hidden" name="kode" value={f.kode} />
                                <input
                                  type="hidden"
                                  name="aktif"
                                  value={aktif ? "0" : "1"}
                                />
                                <span className="min-w-0 text-slate-700">
                                  {f.nama}
                                  {!f.tersedia ? (
                                    <span className="text-slate-400">
                                      {" "}
                                      (belum tersedia)
                                    </span>
                                  ) : null}
                                  <span className="block text-[11px] leading-4 text-slate-500">
                                    {f.deskripsi}
                                  </span>
                                </span>
                                <button
                                  type="submit"
                                  className={`min-h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold text-white transition ${
                                    aktif
                                      ? "bg-emerald-700 hover:bg-emerald-600"
                                      : "bg-slate-400 hover:bg-slate-500"
                                  }`}
                                >
                                  {aktif ? "Aktif" : "Nonaktif"}
                                </button>
                              </form>
                            );
                          })}
                        </div>


                        <div className="space-y-3 rounded-xl border border-emerald-100 bg-white/70 p-3 md:col-span-3">
                          <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                            Domain Khusus (Fondasi)
                          </p>
                          <p className="text-xs leading-5 text-slate-500">
                            Operator mencatat domain tenant dan
                            memverifikasi bukti kepemilikan DNS TXT;
                            operator tidak mengubah isi landing. Domain
                            terverifikasi belum melayani pengunjung sampai
                            ditambahkan manual sebagai custom domain di
                            project Vercel, target CNAME/A dipasang pemilik
                            domain, dan routing host diaktifkan
                            (DOMAIN_KHUSUS_ROUTING=1).
                          </p>
                          {m.domainKhusus.length === 0 ? (
                            <p className="text-sm text-slate-600">
                              Belum ada domain diajukan —{" "}
                              {m.fiturTambahan.some(
                                (x) => x.kode === "DOMAIN_KHUSUS",
                              )
                                ? "entitlement aktif, siap diajukan Admin/Kepala tenant atau dicatat operator di bawah."
                                : "aktifkan entitlement Domain Khusus di atas agar tenant dapat mengajukan."}
                            </p>
                          ) : (
                            <ul className="space-y-3">
                              {m.domainKhusus.map((d) => (
                                <li
                                  key={d.id}
                                  className="rounded-xl border border-slate-200 bg-white p-3"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="min-w-0 break-all font-semibold text-emerald-950">
                                      {d.domain}
                                    </span>
                                    <StatusBadge>
                                      {STATUS_DOMAIN_LABEL[d.status]}
                                    </StatusBadge>
                                  </div>
                                  <p className="mt-1 text-xs leading-5 text-slate-500">
                                    Diajukan
                                    {d.diajukanOleh?.nama
                                      ? ` oleh ${d.diajukanOleh.nama}`
                                      : ""}{" "}
                                    · {formatTanggal(d.createdAt)}
                                    {d.verifiedAt
                                      ? ` · Terverifikasi ${formatTanggal(d.verifiedAt)}`
                                      : ""}
                                    {d.ditinjauOleh?.nama
                                      ? ` · Ditinjau ${d.ditinjauOleh.nama}`
                                      : ""}
                                  </p>
                                  {d.catatan ? (
                                    <p className="mt-1 text-xs leading-5 text-slate-600">
                                      Catatan: {d.catatan}
                                    </p>
                                  ) : null}
                                  {d.hasilCekTerakhir ? (
                                    <p className="mt-1 text-xs leading-5 text-slate-600">
                                      Cek DNS terakhir: {d.hasilCekTerakhir}
                                    </p>
                                  ) : null}
                                  <code className="mt-2 block select-text break-all rounded-lg bg-slate-50 px-2.5 py-2 font-mono text-[11px] leading-5 text-slate-700">
                                    TXT {namaRecordTxt(d.domain)}
                                    <br />
                                    {d.tokenVerifikasi}
                                  </code>
                                  {d.status !== "DITOLAK" &&
                                  d.status !== "NONAKTIF" ? (
                                    <div className="mt-2.5 flex flex-wrap items-end gap-2">
                                      <form action={periksaDnsDomainOperator}>
                                        <input
                                          type="hidden"
                                          name="domainId"
                                          value={d.id}
                                        />
                                        <button
                                          type="submit"
                                          className="min-h-10 rounded-lg border border-emerald-700 px-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
                                        >
                                          Periksa DNS
                                        </button>
                                      </form>
                                      {d.status !== "TERVERIFIKASI" ? (
                                        <>
                                          <form
                                            action={verifikasiDomainOperator}
                                            className="flex flex-wrap items-end gap-2"
                                          >
                                            <input
                                              type="hidden"
                                              name="domainId"
                                              value={d.id}
                                            />
                                            <input
                                              name="catatan"
                                              required
                                              placeholder="Catatan verifikasi (wajib)"
                                              aria-label={`Catatan verifikasi ${d.domain}`}
                                              className={`${inputClass} !w-56 py-1.5 text-sm`}
                                            />
                                            <button
                                              type="submit"
                                              className="min-h-10 rounded-lg bg-emerald-800 px-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
                                            >
                                              Verifikasi (TXT harus cocok)
                                            </button>
                                          </form>
                                          <form
                                            action={tolakDomainOperator}
                                            className="flex flex-wrap items-end gap-2"
                                          >
                                            <input
                                              type="hidden"
                                              name="domainId"
                                              value={d.id}
                                            />
                                            <input
                                              name="catatan"
                                              required
                                              placeholder="Alasan tolak (wajib)"
                                              aria-label={`Alasan tolak ${d.domain}`}
                                              className={`${inputClass} !w-48 py-1.5 text-sm`}
                                            />
                                            <button
                                              type="submit"
                                              className="min-h-10 rounded-lg bg-red-700 px-3 text-sm font-semibold text-white transition hover:bg-red-600"
                                            >
                                              Tolak
                                            </button>
                                          </form>
                                        </>
                                      ) : null}
                                      <form
                                        action={nonaktifkanDomainOperator}
                                        className="flex flex-wrap items-end gap-2"
                                      >
                                        <input
                                          type="hidden"
                                          name="domainId"
                                          value={d.id}
                                        />
                                        <input
                                          name="catatan"
                                          required
                                          placeholder="Catatan nonaktif (wajib)"
                                          aria-label={`Catatan nonaktif ${d.domain}`}
                                          className={`${inputClass} !w-48 py-1.5 text-sm`}
                                        />
                                        <button
                                          type="submit"
                                          className="min-h-10 rounded-lg bg-slate-600 px-3 text-sm font-semibold text-white transition hover:bg-slate-500"
                                        >
                                          Nonaktifkan
                                        </button>
                                      </form>
                                    </div>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          )}
                          {m.fiturTambahan.some(
                            (x) => x.kode === "DOMAIN_KHUSUS",
                          ) ? (
                            <form
                              action={catatDomainKhususOperator}
                              className="flex flex-wrap items-end gap-2"
                            >
                              <input
                                type="hidden"
                                name="madrasahId"
                                value={m.id}
                              />
                              <input
                                name="domain"
                                required
                                placeholder="Catat domain tenant, mis. mtscontoh.sch.id"
                                aria-label={`Catat domain khusus ${m.nama}`}
                                className={`${inputClass} min-w-0 flex-1 py-1.5 text-sm`}
                              />
                              <button
                                type="submit"
                                className="min-h-10 shrink-0 rounded-lg bg-emerald-800 px-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
                              >
                                Catat Domain
                              </button>
                            </form>
                          ) : null}
                        </div>

                        {m.hapusTerjadwalAt && m.hapusTerjadwalAt <= sekarang ? (
                          <form
                            action={hapusTenantPermanen}
                            className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 md:col-span-3"
                          >
                            <input type="hidden" name="madrasahId" value={m.id} />
                            <p className="text-xs font-bold uppercase tracking-wide text-red-800">
                              Hapus Permanen (tenggang lewat)
                            </p>
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <input
                                name="konfirmasiSlug"
                                required
                                placeholder={`Ketik slug: ${m.slug}`}
                                className={`${inputClass} py-1.5 text-sm`}
                                aria-label={`Konfirmasi slug penghapusan ${m.nama}`}
                              />
                              <button
                                type="submit"
                                className="min-h-10 shrink-0 rounded-lg bg-red-700 px-3 text-sm font-semibold text-white transition hover:bg-red-600"
                              >
                                Hapus Permanen
                              </button>
                            </div>
                          </form>
                        ) : null}
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-xs leading-5 text-slate-500">
            Menonaktifkan langganan tidak menghapus data. Penghapusan permanen
            hanya tersedia untuk tenant yang meminta hapus sendiri dan masa
            tenggang 30 harinya sudah lewat.
          </p>
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <h2 className="mb-2 font-semibold text-emerald-950">
            Tambah Sekolah/Madrasah Baru
          </h2>
          <p className="mb-4 text-sm text-slate-600">
            Semua sekolah/madrasah mendapat fitur inti yang sama: {FITUR_INTI.join(", ")}.
            Fitur tambahan berbayar diaktifkan per sekolah/madrasah lewat entitlement,
            bukan cabang kode per pelanggan. Admin awal menerima tautan
            undangan sekali pakai untuk mengatur kata sandinya sendiri.
          </p>
          <form action={tambahMadrasahOperator} className="grid gap-4 md:grid-cols-2">
            <Field label="Nama Sekolah/Madrasah">
              <input name="namaMadrasah" required className={inputClass} />
            </Field>
            <Field label="Slug (opsional, untuk tautan PPDB)">
              <input name="slug" placeholder="otomatis dari nama" className={inputClass} />
            </Field>
            <Field label="NPSN (opsional)">
              <input name="npsn" className={inputClass} />
            </Field>
            <Field label="Status Langganan Awal">
              <select name="status" className={inputClass} defaultValue="UJI_COBA">
                <option value="UJI_COBA">Uji Coba</option>
                <option value="AKTIF">Aktif</option>
                <option value="NONAKTIF">Nonaktif</option>
              </select>
            </Field>
            <Field label="Nama Admin Awal">
              <input name="namaAdmin" required className={inputClass} />
            </Field>
            <Field label="Email Admin Awal">
              <input name="emailAdmin" type="email" required className={inputClass} />
            </Field>
            <fieldset className="md:col-span-2">
              <legend className="mb-2 text-sm font-medium text-slate-700">
                Jenjang Aktif Sekolah/Madrasah (wajib, boleh lebih dari satu)
              </legend>
              <div className="flex flex-wrap gap-4">
                {JENJANG_STANDAR.map((j) => (
                  <label key={j.kode} className="flex items-center gap-2 text-sm text-slate-700">
                    <input name="jenjang" type="checkbox" value={j.kode} />
                    {j.kode} — {j.nama}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Contoh SMP saja centang SMP, MTs saja centang MTs. Admin sekolah/madrasah
                hanya melihat jenjang aktif ini dan mengelola kelas/rombelnya.
              </p>
            </fieldset>
            <fieldset className="md:col-span-2">
              <legend className="mb-2 text-sm font-medium text-slate-700">
                Fitur Tambahan Awal (dapat diubah kapan saja)
              </legend>
              <div className="flex flex-wrap gap-4">
                {KATALOG_FITUR_TAMBAHAN.filter((f) => f.tersedia).map((f) => (
                  <label key={f.kode} className="flex items-center gap-2 text-sm text-slate-700">
                    <input name="fitur" type="checkbox" value={f.kode} />
                    {f.nama}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="md:col-span-2">
              <button type="submit" className={buttonClass}>
                Buat Sekolah/Madrasah &amp; Undangan Admin
              </button>
            </div>
          </form>
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <h2 className="mb-2 font-semibold text-emerald-950">
            Checklist Onboarding Tenant Baru &amp; SOP Singkat
          </h2>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
            <li>
              Buat tenant lewat <strong>Tambah Sekolah/Madrasah Baru</strong>{" "}
              dengan jenjang aktif yang benar (umum SD/SMP/SMA/SMK atau
              madrasah RA/MI/MTs/MA/MAK) dan kirim tautan undangan ke Admin
              awal; Admin mengatur kata sandinya sendiri.
            </li>
            <li>
              Aktifkan fitur tambahan sesuai paket (landing page, WhatsApp,
              pembayaran SPP, berkas, perpustakaan/inventaris/persuratan,
              CBT/LMS, domain khusus) lewat Kelola pada daftar tenant.
            </li>
            <li>
              Admin tenant menyiapkan tahun ajaran &amp; semester, mengimpor
              data guru/siswa (menu Impor Data), menyusun rombel dan
              penempatan, membuat jenis tagihan SPP, lalu membuat akun
              pengguna dan portal siswa/wali. Checklist statusnya tampil di
              dashboard Admin.
            </li>
            <li>
              Setup Awal &amp; Tenant Demo hanya untuk operator (menu Setup
              Awal &amp; Demo di konsol ini); tenant Admin/Kepala tidak dapat
              membukanya setelah operator pertama terbentuk.
            </li>
          </ol>
          <div className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950">
            <strong>Backup &amp; reset, apa adanya:</strong> backup otomatis
            terjadwal <strong>belum tersedia</strong> — jangan menjanjikannya
            ke pelanggan. SOP saat ini: Admin/Kepala mengunduh ekspor data
            tenant secara berkala dari Privasi &amp; Data dan menyimpannya di
            tempat aman milik sekolah/madrasah. Reset kata sandi staf/siswa/
            wali dilakukan Admin lewat menu Pengguna; bila Admin terkunci,
            operator memverifikasi identitas lewat jalur resmi lalu membantu
            pemulihan — kata sandi tidak pernah dikirim lewat chat, dan
            operator tidak membuka isi data tenant tanpa izin bantuan
            sementara yang tercatat di audit log.
          </div>
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <h2 className="mb-2 font-semibold text-emerald-950">
            Izin Bantuan Aktif untuk Anda
          </h2>
          <p className="mb-4 text-sm text-slate-600">
            Izin diberikan Admin/Kepala Sekolah/Madrasah, berbatas waktu, dapat dicabut
            kapan saja, dan setiap pemakaian tercatat di audit log sekolah/madrasah.
          </p>
          {izinAktif.length === 0 ? (
            <p className="text-sm text-slate-500">
              Tidak ada izin bantuan aktif. Anda tidak dapat membuka data
              sekolah/madrasah mana pun saat ini.
            </p>
          ) : (
            <ul className="space-y-3">
              {izinAktif.map((izin) => (
                <li
                  key={izin.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 px-4 py-3"
                >
                  <div className="text-sm">
                    <p className="font-semibold text-emerald-950">
                      {izin.madrasah.nama}
                    </p>
                    <p className="text-slate-600">
                      Alasan: {izin.alasan} · Berakhir{" "}
                      {izin.berakhirAt.toLocaleString("id-ID", {
                        timeZone: "Asia/Jakarta",
                      })}{" "}
                      WIB
                    </p>
                  </div>
                  <form action={masukTenantBantuan}>
                    <input type="hidden" name="izinId" value={izin.id} />
                    <button type="submit" className={buttonClass}>
                      Masuk dengan Izin Bantuan
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

    </>
  );
}