import type {
  JenisNotifikasiWhatsApp,
  StatusAntreanWhatsApp,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import { formatTanggal, tanggalHariIni } from "@/lib/kegiatan";
import { formatRupiah, sisaTagihan } from "@/lib/keuangan";
import {
  JENIS_WA_LABEL,
  JENIS_WA_LIST,
  PLACEHOLDER_WA,
  ROLE_KELOLA_WHATSAPP,
  STATUS_ANTREAN_WA_LABEL,
  STATUS_ANTREAN_WA_LIST,
  TEMPLATE_WA_BAWAAN,
  pengirimWhatsApp,
  tampilNomorWhatsApp,
} from "@/lib/whatsapp";
import {
  buatAntreanDariAbsensiAlpa,
  buatAntreanDariPengumuman,
  buatAntreanDariPpdb,
  buatPengingatSppPerKelas,
  buatPengingatSppTagihan,
  simpanNomorWhatsAppSiswa,
  simpanTemplateWhatsApp,
  tandaiAntreanGagal,
  tandaiAntreanTerkirim,
} from "@/app/actions/whatsapp";
import {
  Card,
  EmptyRow,
  ErrorBanner,
  Field,
  PageTitle,
  StatusBadge,
  SuccessBanner,
  buttonClass,
  inputClass,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

// Notifikasi WhatsApp TANPA API Meta dan tanpa gateway tidak resmi:
// antrean dibuat sistem, petugas mengirim lewat tautan wa.me resmi
// (teks terisi) dari perangkatnya, lalu menandai terkirim/gagal manual.

export default async function NotifikasiWhatsAppPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    sukses?: string;
    status?: string;
    jenis?: string;
    rombelId?: string;
  }>;
}) {
  const session = await requireRole(ROLE_KELOLA_WHATSAPP);
  await requireFitur(session.madrasahId, "NOTIFIKASI_WHATSAPP");
  const madrasahId = session.madrasahId;
  const params = await searchParams;
  const bisaKelola = !session.aksesBantuanId;
  const statusFilter = STATUS_ANTREAN_WA_LIST.includes(
    params.status as StatusAntreanWhatsApp,
  )
    ? (params.status as StatusAntreanWhatsApp)
    : undefined;
  const jenisFilter = JENIS_WA_LIST.includes(
    params.jenis as JenisNotifikasiWhatsApp,
  )
    ? (params.jenis as JenisNotifikasiWhatsApp)
    : undefined;

  const [
    antreanList,
    hitungStatus,
    rombelList,
    pengumumanList,
    pendaftarList,
    tagihanList,
    siswaList,
    templateList,
  ] = await Promise.all([
    prisma.antreanNotifikasiWhatsApp.findMany({
      where: {
        madrasahId,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(jenisFilter ? { jenis: jenisFilter } : {}),
        ...(params.rombelId ? { rombelId: params.rombelId } : {}),
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        rombel: { select: { nama: true } },
        siswa: { select: { nama: true } },
        dibuatOleh: { select: { nama: true } },
        ditandaiOleh: { select: { nama: true } },
      },
    }),
    prisma.antreanNotifikasiWhatsApp.groupBy({
      by: ["status"],
      where: { madrasahId },
      _count: { _all: true },
    }),
    prisma.rombel.findMany({
      where: {
        madrasahId,
        deletedAt: null,
        tingkat: { jenjang: { isAktif: true, deletedAt: null } },
      },
      orderBy: [{ tahunAjaran: { nama: "desc" } }, { nama: "asc" }],
      include: { tingkat: { include: { jenjang: true } }, tahunAjaran: true },
    }),
    prisma.pengumuman.findMany({
      where: { madrasahId, isAktif: true, target: { not: "GURU" } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, judul: true, target: true },
    }),
    prisma.pendaftarPPDB.findMany({
      where: { madrasahId, status: { in: ["DITERIMA", "DAFTAR_ULANG"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, nama: true, namaWali: true, nomorPendaftaran: true },
    }),
    prisma.tagihan.findMany({
      where: { madrasahId, status: { in: ["BELUM_LUNAS", "SEBAGIAN"] } },
      orderBy: [{ jatuhTempo: "asc" }, { createdAt: "asc" }],
      take: 100,
      include: {
        siswa: { select: { nama: true } },
        jenisTagihan: { select: { nama: true } },
        pembayaran: { select: { jumlah: true, voidedAt: true } },
      },
    }),
    prisma.siswa.findMany({
      where: { madrasahId, deletedAt: null, status: "AKTIF" },
      orderBy: { nama: "asc" },
      take: 300,
      select: {
        id: true,
        nama: true,
        noWhatsApp: true,
        telepon: true,
        waliMurid: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
          take: 1,
          select: { nama: true, noWhatsApp: true, telepon: true },
        },
        penempatanSiswa: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { rombel: { select: { nama: true } } },
        },
      },
    }),
    prisma.templatePesanWhatsApp.findMany({ where: { madrasahId } }),
  ]);

  const templatePerJenis = new Map(templateList.map((t) => [t.jenis, t.isi]));
  const labelRombel = (r: (typeof rombelList)[number]) =>
    `${r.tingkat.jenjang.kode} · ${r.tingkat.nama} · ${r.nama} (${r.tahunAjaran.nama})`;

  return (
    <>
      <PageTitle
        title="Notifikasi WhatsApp"
        description="Tanpa API Meta dan tanpa gateway tidak resmi: sistem membuat antrean pesan, petugas menekan Kirim via WhatsApp (tautan wa.me resmi, teks sudah terisi) dari perangkatnya sendiri, lalu menandai terkirim/gagal secara manual."
      />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />
      {!bisaKelola ? (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Anda masuk lewat izin bantuan operator: antrean hanya dapat dilihat,
          tidak dapat dibuat/ditandai/diubah.
        </p>
      ) : null}

      <div className="mb-6 grid grid-cols-3 gap-3 sm:gap-4">
        {STATUS_ANTREAN_WA_LIST.map((status) => (
          <Card key={status}>
            <p className="text-sm text-slate-500">
              {STATUS_ANTREAN_WA_LABEL[status]}
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-950">
              {hitungStatus.find((h) => h.status === status)?._count._all ?? 0}
            </p>
          </Card>
        ))}
      </div>

      {bisaKelola ? (
        <div className="mb-6 grid gap-4 sm:gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-1 font-semibold text-emerald-950">
              Pengingat SPP per Kelas
            </h2>
            <p className="mb-3 text-sm text-slate-600">
              Membuat antrean untuk semua tagihan belum lunas siswa aktif di
              kelas terpilih. Antrean menunggu yang sama tidak digandakan.
            </p>
            <form action={buatPengingatSppPerKelas} className="space-y-3">
              <Field label="Kelas / Rombel">
                <select name="rombelId" required className={inputClass} defaultValue="">
                  <option value="">— Pilih kelas —</option>
                  {rombelList.map((r) => (
                    <option key={r.id} value={r.id}>{labelRombel(r)}</option>
                  ))}
                </select>
              </Field>
              <Field label="Periode (opsional, contoh Desember 2026)">
                <input name="periodeLabel" className={inputClass} />
              </Field>
              <button type="submit" className={buttonClass}>
                Buat Antrean Pengingat SPP
              </button>
            </form>
            <form action={buatPengingatSppTagihan} className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <Field label="Atau satu tagihan belum lunas">
                <select name="tagihanId" required className={inputClass} defaultValue="">
                  <option value="">— Pilih tagihan —</option>
                  {tagihanList.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.siswa.nama} · {t.jenisTagihan.nama} {t.periodeLabel} · sisa {formatRupiah(sisaTagihan(t))}
                    </option>
                  ))}
                </select>
              </Field>
              <button type="submit" className={buttonClass}>
                Buat Antrean Tagihan Ini
              </button>
            </form>
          </Card>

          <Card>
            <h2 className="mb-1 font-semibold text-emerald-950">
              Buat Antrean Lainnya
            </h2>
            <p className="mb-3 text-sm text-slate-600">
              Pembayaran diterima dibuat otomatis saat pembayaran dicatat
              bendahara atau pengajuan portal disetujui.
            </p>
            <form action={buatAntreanDariPengumuman} className="space-y-3">
              <Field label="Pengumuman aktif">
                <select name="pengumumanId" required className={inputClass} defaultValue="">
                  <option value="">— Pilih pengumuman —</option>
                  {pengumumanList.map((p) => (
                    <option key={p.id} value={p.id}>{p.judul}</option>
                  ))}
                </select>
              </Field>
              <Field label="Batasi kelas (opsional)">
                <select name="rombelId" className={inputClass} defaultValue="">
                  <option value="">— Semua kelas —</option>
                  {rombelList.map((r) => (
                    <option key={r.id} value={r.id}>{labelRombel(r)}</option>
                  ))}
                </select>
              </Field>
              <button type="submit" className={buttonClass}>
                Buat Antrean Pengumuman
              </button>
            </form>
            <form action={buatAntreanDariPpdb} className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <Field label="Pendaftar PPDB diterima">
                <select name="pendaftarId" required className={inputClass} defaultValue="">
                  <option value="">— Pilih pendaftar —</option>
                  {pendaftarList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama} ({p.nomorPendaftaran}) · wali {p.namaWali}
                    </option>
                  ))}
                </select>
              </Field>
              <button type="submit" className={buttonClass}>
                Buat Antrean PPDB Diterima
              </button>
            </form>
            <form action={buatAntreanDariAbsensiAlpa} className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tanggal absensi alpa">
                  <input name="tanggal" type="date" required defaultValue={tanggalHariIni()} className={inputClass} />
                </Field>
                <Field label="Batasi kelas (opsional)">
                  <select name="rombelId" className={inputClass} defaultValue="">
                    <option value="">— Semua kelas —</option>
                    {rombelList.map((r) => (
                      <option key={r.id} value={r.id}>{labelRombel(r)}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <button type="submit" className={buttonClass}>
                Buat Antrean Absensi Alpa
              </button>
            </form>
          </Card>
        </div>
      ) : null}

      <Card>
        <h2 className="mb-3 font-semibold text-emerald-950">
          Antrean Pesan ({antreanList.length})
        </h2>
        <form method="get" className="mb-4 grid gap-3 sm:grid-cols-4">
          <Field label="Status">
            <select name="status" defaultValue={statusFilter ?? ""} className={inputClass}>
              <option value="">— Semua status —</option>
              {STATUS_ANTREAN_WA_LIST.map((s) => (
                <option key={s} value={s}>{STATUS_ANTREAN_WA_LABEL[s]}</option>
              ))}
            </select>
          </Field>
          <Field label="Jenis">
            <select name="jenis" defaultValue={jenisFilter ?? ""} className={inputClass}>
              <option value="">— Semua jenis —</option>
              {JENIS_WA_LIST.map((j) => (
                <option key={j} value={j}>{JENIS_WA_LABEL[j]}</option>
              ))}
            </select>
          </Field>
          <Field label="Kelas / Rombel">
            <select name="rombelId" defaultValue={params.rombelId ?? ""} className={inputClass}>
              <option value="">— Semua kelas —</option>
              {rombelList.map((r) => (
                <option key={r.id} value={r.id}>{labelRombel(r)}</option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <button type="submit" className={buttonClass}>Terapkan Filter</button>
          </div>
        </form>

        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Penerima</th>
                <th className={thClass}>Jenis & Pesan</th>
                <th className={thClass}>Status</th>
                <th className={thClass}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {antreanList.length === 0 ? (
                <EmptyRow colSpan={4} text="Belum ada antrean WhatsApp untuk filter ini. Buat pengingat SPP per kelas di atas." />
              ) : (
                antreanList.map((a) => (
                  <tr key={a.id}>
                    <td className={tdClass}>
                      <span className="font-medium">{a.namaPenerima}</span>
                      <span className="block text-xs text-slate-500">
                        {tampilNomorWhatsApp(a.nomorWhatsApp)}
                        {a.siswa ? ` · siswa ${a.siswa.nama}` : ""}
                        {a.rombel ? ` · ${a.rombel.nama}` : ""}
                      </span>
                      <span className="block text-xs text-slate-500">
                        Dibuat {formatTanggal(a.createdAt)}
                        {a.dibuatOleh ? ` oleh ${a.dibuatOleh.nama}` : ""}
                      </span>
                    </td>
                    <td className={tdClass}>
                      <span className="font-medium">{JENIS_WA_LABEL[a.jenis]}</span>
                      <span className="mt-1 block max-w-md whitespace-pre-line text-xs leading-5 text-slate-600">
                        {a.isiPesan}
                      </span>
                    </td>
                    <td className={tdClass}>
                      <StatusBadge>{STATUS_ANTREAN_WA_LABEL[a.status]}</StatusBadge>
                      {a.ditandaiAt ? (
                        <span className="mt-1 block text-xs text-slate-500">
                          {formatTanggal(a.ditandaiAt)}
                          {a.ditandaiOleh ? ` · ${a.ditandaiOleh.nama}` : ""}
                        </span>
                      ) : null}
                      {a.catatanGagal ? (
                        <span className="mt-1 block text-xs text-red-700">
                          {a.catatanGagal}
                        </span>
                      ) : null}
                    </td>
                    <td className={`${tdClass} sel-aksi`}>
                      <div className="flex items-center gap-2">
                        <a
                          href={pengirimWhatsApp.tautanKirim(a)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 sm:min-h-0"
                        >
                          Kirim via WhatsApp
                        </a>
                        {bisaKelola ? (
                          <>
                            <form action={tandaiAntreanTerkirim}>
                              <input type="hidden" name="antreanId" value={a.id} />
                              <button type="submit" className="min-h-11 w-full rounded-xl border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 sm:min-h-0">
                                Tandai Terkirim
                              </button>
                            </form>
                            <form action={tandaiAntreanGagal} className="space-y-2">
                              <input type="hidden" name="antreanId" value={a.id} />
                              <input
                                name="catatanGagal"
                                required
                                placeholder="Alasan gagal (wajib)"
                                className={inputClass}
                              />
                              <button type="submit" className="min-h-11 w-full rounded-xl border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 sm:min-h-0">
                                Tandai Gagal
                              </button>
                            </form>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {bisaKelola ? (
        <div className="mt-6 grid gap-4 sm:gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="mb-1 font-semibold text-emerald-950">
              Nomor WhatsApp Siswa & Wali
            </h2>
            <p className="mb-3 text-sm text-slate-600">
              Penerima antrean adalah wali pertama bernomor valid, bila tidak
              ada baru nomor siswa. Format 08... atau +62 8... diterima dan
              disimpan ternormalisasi.
            </p>
            <form action={simpanNomorWhatsAppSiswa} className="space-y-3">
              <Field label="Siswa">
                <select name="siswaId" required className={inputClass} defaultValue="">
                  <option value="">— Pilih siswa —</option>
                  {siswaList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama}
                      {s.penempatanSiswa[0] ? ` · ${s.penempatanSiswa[0].rombel.nama}` : ""}
                      {s.waliMurid[0]?.noWhatsApp || s.waliMurid[0]?.telepon || s.noWhatsApp || s.telepon
                        ? ""
                        : " · belum ada nomor"}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="No. WhatsApp Siswa (kosongkan untuk menghapus)">
                <input name="noWhatsAppSiswa" inputMode="tel" placeholder="08..." className={inputClass} />
              </Field>
              <Field label="Nama Wali">
                <input name="namaWali" className={inputClass} />
              </Field>
              <Field label="No. WhatsApp Wali (kosongkan untuk menghapus)">
                <input name="noWhatsAppWali" inputMode="tel" placeholder="08..." className={inputClass} />
              </Field>
              <button type="submit" className={buttonClass}>
                Simpan Nomor WhatsApp
              </button>
            </form>
            <p className="mt-3 text-xs text-slate-500">
              Memilih siswa lalu menyimpan akan mengganti nomor sesuai isian
              form ini; periksa nomor lama di Data Siswa/Portal bila ragu.
            </p>
          </Card>

          <Card>
            <h2 className="mb-1 font-semibold text-emerald-950">
              Template Pesan
            </h2>
            {session.role === "ADMIN_MADRASAH" ? (
              <>
                <p className="mb-3 text-sm text-slate-600">
                  Placeholder aman:{" "}
                  {PLACEHOLDER_WA.map((p) => `{${p}}`).join(" ")}. Placeholder
                  di luar daftar ditolak server. Antrean lama tidak berubah
                  (isi pesan adalah snapshot).
                </p>
                <div className="space-y-4">
                  {JENIS_WA_LIST.map((jenis) => (
                    <form key={jenis} action={simpanTemplateWhatsApp} className="space-y-2">
                      <input type="hidden" name="jenis" value={jenis} />
                      <Field label={JENIS_WA_LABEL[jenis]}>
                        <textarea
                          name="isi"
                          required
                          rows={4}
                          defaultValue={templatePerJenis.get(jenis) ?? TEMPLATE_WA_BAWAAN[jenis]}
                          className={inputClass}
                        />
                      </Field>
                      <button type="submit" className={buttonClass}>
                        Simpan Template {JENIS_WA_LABEL[jenis]}
                      </button>
                    </form>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-600">
                Template hanya dapat diedit Admin Madrasah. Antrean memakai
                template tenant yang berlaku saat antrean dibuat.
              </p>
            )}
          </Card>
        </div>
      ) : null}
    </>
  );
}
