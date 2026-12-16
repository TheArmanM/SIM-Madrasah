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
import { JENJANG_STANDAR } from "@/lib/jenjang";
import {
  buttonClass,
  Card,
  Field,
  EmptyRow,
  ErrorBanner,
  inputClass,
  PageTitle,
  StatusBadge,
  SuccessBanner,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

/**
 * Konsol Operator Platform. Operator hanya melihat daftar tenant dan
 * agregat operasional — bukan isi data madrasah. Masuk ke tenant hanya
 * lewat izin bantuan sementara yang diberikan madrasah.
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
    { label: "Madrasah Terdaftar", nilai: madrasahList.length },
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
        description="Daftar madrasah dan status langganan. Isi data madrasah tidak dapat dibuka operator kecuali madrasah memberi izin bantuan sementara."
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
            madrasah. Admin mengatur kata sandinya sendiri.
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
          <h2 className="mb-2 font-semibold text-emerald-950">
            Tambah Madrasah Baru
          </h2>
          <p className="mb-4 text-sm text-slate-600">
            Semua madrasah mendapat fitur inti yang sama: {FITUR_INTI.join(", ")}.
            Fitur tambahan berbayar diaktifkan per madrasah lewat entitlement,
            bukan cabang kode per pelanggan. Admin awal menerima tautan
            undangan sekali pakai untuk mengatur kata sandinya sendiri.
          </p>
          <form action={tambahMadrasahOperator} className="grid gap-4 md:grid-cols-2">
            <Field label="Nama Madrasah">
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
                Jenjang Aktif Madrasah (wajib, boleh lebih dari satu)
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
                Contoh pelanggan MTs saja cukup centang MTs. Admin madrasah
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
                Buat Madrasah &amp; Undangan Admin
              </button>
            </div>
          </form>
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <h2 className="mb-2 font-semibold text-emerald-950">
            Izin Bantuan Aktif untuk Anda
          </h2>
          <p className="mb-4 text-sm text-slate-600">
            Izin diberikan Admin/Kepala Madrasah, berbatas waktu, dapat dicabut
            kapan saja, dan setiap pemakaian tercatat di audit log madrasah.
          </p>
          {izinAktif.length === 0 ? (
            <p className="text-sm text-slate-500">
              Tidak ada izin bantuan aktif. Anda tidak dapat membuka data
              madrasah mana pun saat ini.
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

      <div className="mt-6">
        <Card>
          <h2 className="mb-4 font-semibold text-emerald-950">Daftar Madrasah</h2>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Madrasah</th>
                  <th className={thClass}>Pengguna</th>
                  <th className={thClass}>Siswa Aktif</th>
                  <th className={thClass}>Guru Aktif</th>
                  <th className={thClass}>Rombel</th>
                  <th className={thClass}>Pendaftar PPDB</th>
                  <th className={thClass}>Terdaftar</th>
                  <th className={thClass}>Status Langganan</th>
                </tr>
              </thead>
              <tbody>
                {madrasahList.length === 0 ? (
                  <EmptyRow colSpan={8} text="Belum ada madrasah terdaftar." />
                ) : (
                  madrasahList.map((m) => (
                    <tr key={m.id}>
                      <td className={tdClass}>
                        <span className="font-medium">{m.nama}</span>
                        <span className="block text-xs text-slate-500">
                          /ppdb/{m.slug}
                          {m.npsn ? ` · NPSN ${m.npsn}` : ""}
                        </span>
                        {m.hapusDimintaAt && m.hapusTerjadwalAt ? (
                          <span className="mt-1 block text-xs font-semibold text-red-700">
                            Penghapusan diminta madrasah; tenggang sampai{" "}
                            {formatTanggal(m.hapusTerjadwalAt)}.
                          </span>
                        ) : null}
                      </td>
                      <td className={tdClass}>{m._count.memberships}</td>
                      <td className={tdClass}>{m._count.siswa}</td>
                      <td className={tdClass}>{m._count.guru}</td>
                      <td className={tdClass}>{m._count.rombel}</td>
                      <td className={tdClass}>{m._count.pendaftarPPDB}</td>
                      <td className={tdClass}>{formatTanggal(m.createdAt)}</td>
                      <td className={tdClass}>
                        <StatusBadge>
                          {STATUS_LANGGANAN_LABEL[m.statusLangganan]}
                        </StatusBadge>
                        <form
                          action={ubahStatusLangganan}
                          className="mt-2 flex items-center gap-2"
                        >
                          <input type="hidden" name="madrasahId" value={m.id} />
                          <select
                            name="status"
                            defaultValue={m.statusLangganan}
                            className={`${inputClass} !w-auto py-1.5 text-xs`}
                            aria-label={`Status langganan ${m.nama}`}
                          >
                            <option value="UJI_COBA">Uji Coba</option>
                            <option value="AKTIF">Aktif</option>
                            <option value="NONAKTIF">Nonaktif</option>
                          </select>
                          <button
                            type="submit"
                            className="min-h-9 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                          >
                            Simpan
                          </button>
                        </form>
                        <form action={ubahJenjangMadrasah} className="mt-3 space-y-2">
                          <input type="hidden" name="madrasahId" value={m.id} />
                          <p className="text-xs font-semibold text-slate-600">
                            Jenjang Aktif
                            {!m.jenjangDikonfirmasi ? (
                              <span className="ml-1 font-bold text-amber-700">
                                (pengajuan pendaftaran, belum dikonfirmasi)
                              </span>
                            ) : null}
                          </p>
                          <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                            {JENJANG_STANDAR.map((j) => (
                              <label key={j.kode} className="flex items-center gap-1.5 text-xs text-slate-700">
                                <input
                                  name="jenjang"
                                  type="checkbox"
                                  value={j.kode}
                                  defaultChecked={
                                    m.jenjangDikonfirmasi
                                      ? m.jenjang.some((x) => x.kode === j.kode && x.isAktif)
                                      : m.jenjangDiminta.includes(j.kode)
                                  }
                                />
                                {j.kode}
                              </label>
                            ))}
                          </div>
                          <button
                            type="submit"
                            className="min-h-9 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                          >
                            {m.jenjangDikonfirmasi ? "Simpan Jenjang" : "Konfirmasi Jenjang"}
                          </button>
                        </form>
                        <div className="mt-3 space-y-1.5">
                          <p className="text-xs font-semibold text-slate-600">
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
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <input type="hidden" name="madrasahId" value={m.id} />
                                <input type="hidden" name="kode" value={f.kode} />
                                <input
                                  type="hidden"
                                  name="aktif"
                                  value={aktif ? "0" : "1"}
                                />
                                <span className="text-slate-700">
                                  {f.nama}
                                  {!f.tersedia ? (
                                    <span className="text-slate-400"> (belum tersedia)</span>
                                  ) : null}
                                </span>
                                <button
                                  type="submit"
                                  className={`min-h-8 shrink-0 rounded-lg px-2.5 py-1 font-semibold text-white transition ${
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
                        {m.hapusTerjadwalAt && m.hapusTerjadwalAt <= sekarang ? (
                          <form action={hapusTenantPermanen} className="mt-3 space-y-2">
                            <input type="hidden" name="madrasahId" value={m.id} />
                            <input
                              name="konfirmasiSlug"
                              required
                              placeholder={`Ketik slug: ${m.slug}`}
                              className={`${inputClass} py-1.5 text-xs`}
                              aria-label={`Konfirmasi slug penghapusan ${m.nama}`}
                            />
                            <button
                              type="submit"
                              className="min-h-9 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-600"
                            >
                              Hapus Permanen (tenggang lewat)
                            </button>
                          </form>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Menonaktifkan langganan tidak menghapus data. Penghapusan permanen
            hanya tersedia untuk tenant yang meminta hapus sendiri dan masa
            tenggang 30 harinya sudah lewat.
          </p>
        </Card>
      </div>
    </>
  );
}
