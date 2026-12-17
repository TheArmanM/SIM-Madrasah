import Link from "next/link";
import type { StatusPengajuanPembayaran, StatusTagihan } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur, tenantPunyaFitur } from "@/lib/fitur";
import { formatTanggal } from "@/lib/kegiatan";
import {
  formatRupiah,
  sisaTagihan,
  STATUS_TAGIHAN_LABEL,
  STATUS_TAGIHAN_LIST,
  totalTerbayar,
} from "@/lib/keuangan";
import {
  METODE_PENGAJUAN_LABEL,
  ROLE_TINJAU_PEMBAYARAN,
  STATUS_PENGAJUAN_LABEL,
  STATUS_PENGAJUAN_LIST,
} from "@/lib/pembayaran-demo";
import {
  setujuiPengajuanPembayaran,
  tolakPengajuanPembayaran,
} from "@/app/actions/pembayaran-demo";
import { KeuanganNav } from "@/components/keuangan-nav";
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

// Payment SPP DEMO/manual per kelas. BUKAN payment gateway dan tidak
// memindahkan uang sungguhan: wali/siswa mengajukan dari portal
// (transfer manual / QRIS demo / VA demo berlabel DEMO), Bendahara/
// Admin/Kepala menyetujui atau menolak di sini. Persetujuan membuat
// Pembayaran sah + kwitansi + kas secara atomik.

export default async function PembayaranDemoPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    sukses?: string;
    rombelId?: string;
    status?: string;
    periode?: string;
    cari?: string;
    statusPengajuan?: string;
  }>;
}) {
  const session = await requireRole(ROLE_TINJAU_PEMBAYARAN);
  await requireFitur(session.madrasahId, "PAYMENT_GATEWAY_SPP");
  const madrasahId = session.madrasahId;
  const params = await searchParams;
  const bisaTinjau = !session.aksesBantuanId;
  const statusFilter = STATUS_TAGIHAN_LIST.includes(params.status as StatusTagihan)
    ? (params.status as StatusTagihan)
    : undefined;
  const statusPengajuanFilter = STATUS_PENGAJUAN_LIST.includes(
    params.statusPengajuan as StatusPengajuanPembayaran,
  )
    ? (params.statusPengajuan as StatusPengajuanPembayaran)
    : undefined;
  const cari = (params.cari ?? "").trim().toLowerCase();

  const [rombelList, periodeRows, uploadAktif] = await Promise.all([
    prisma.rombel.findMany({
      where: {
        madrasahId,
        deletedAt: null,
        tingkat: { jenjang: { isAktif: true, deletedAt: null } },
      },
      orderBy: [{ tahunAjaran: { nama: "desc" } }, { nama: "asc" }],
      include: { tingkat: { include: { jenjang: true } }, tahunAjaran: true },
    }),
    prisma.tagihan.findMany({
      where: { madrasahId },
      distinct: ["periodeLabel"],
      select: { periodeLabel: true },
      orderBy: { periodeLabel: "desc" },
    }),
    tenantPunyaFitur(madrasahId, "UPLOAD_BERKAS"),
  ]);

  const penempatan = await prisma.penempatanSiswa.findMany({
    where: { madrasahId, rombelId: { in: rombelList.map((r) => r.id) } },
    orderBy: { createdAt: "desc" },
    select: { siswaId: true, rombelId: true },
  });
  const rombelPerSiswa = new Map<string, string>();
  for (const p of penempatan) {
    if (!rombelPerSiswa.has(p.siswaId)) rombelPerSiswa.set(p.siswaId, p.rombelId);
  }
  const rombelPerId = new Map(rombelList.map((r) => [r.id, r]));
  const labelRombel = (rombelId: string | undefined) => {
    const r = rombelId ? rombelPerId.get(rombelId) : undefined;
    return r ? `${r.tingkat.nama} · ${r.nama}` : "Tanpa kelas";
  };

  const [tagihanSemua, pengajuanList] = await Promise.all([
    prisma.tagihan.findMany({
      where: {
        madrasahId,
        status: { not: "BATAL" },
        ...(params.periode ? { periodeLabel: params.periode } : {}),
      },
      orderBy: [{ jatuhTempo: "asc" }, { createdAt: "asc" }],
      include: {
        siswa: { select: { id: true, nama: true, nis: true } },
        jenisTagihan: { select: { nama: true } },
        pembayaran: { select: { jumlah: true, voidedAt: true } },
        pengajuanPembayaran: {
          orderBy: { createdAt: "desc" },
          select: { id: true, status: true, nominal: true },
        },
      },
    }),
    prisma.pengajuanPembayaran.findMany({
      where: {
        madrasahId,
        ...(statusPengajuanFilter ? { status: statusPengajuanFilter } : {}),
        ...(params.periode
          ? { tagihan: { periodeLabel: params.periode } }
          : {}),
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        siswa: { select: { id: true, nama: true } },
        tagihan: {
          select: {
            id: true,
            periodeLabel: true,
            jenisTagihan: { select: { nama: true } },
          },
        },
        pengaju: { select: { nama: true } },
        peninjau: { select: { nama: true } },
        buktiBerkas: { select: { id: true, namaAman: true } },
        pembayaran: { select: { id: true, nomorKwitansi: true } },
      },
    }),
  ]);

  // Ringkasan per kelas (mengikuti filter periode).
  interface RingkasanKelas {
    rombelId: string;
    label: string;
    total: number;
    terbayar: number;
    tunggakan: number;
    menungguJumlah: number;
    menungguNominal: number;
  }
  const ringkasanMap = new Map<string, RingkasanKelas>();
  const ringkasanUntuk = (rombelId: string | undefined): RingkasanKelas => {
    const kunci = rombelId ?? "-";
    let r = ringkasanMap.get(kunci);
    if (!r) {
      r = {
        rombelId: kunci,
        label: labelRombel(rombelId),
        total: 0,
        terbayar: 0,
        tunggakan: 0,
        menungguJumlah: 0,
        menungguNominal: 0,
      };
      ringkasanMap.set(kunci, r);
    }
    return r;
  };
  for (const r of rombelList) ringkasanUntuk(r.id);
  for (const t of tagihanSemua) {
    const r = ringkasanUntuk(rombelPerSiswa.get(t.siswaId));
    r.total += t.nominal - t.diskon;
    r.terbayar += totalTerbayar(t.pembayaran);
    r.tunggakan += sisaTagihan(t);
    for (const p of t.pengajuanPembayaran) {
      if (p.status === "MENUNGGU") {
        r.menungguJumlah += 1;
        r.menungguNominal += p.nominal;
      }
    }
  }
  const ringkasanList = [...ringkasanMap.values()].sort((a, b) =>
    a.label.localeCompare(b.label, "id"),
  );

  const tagihanTampil = tagihanSemua.filter((t) => {
    if (statusFilter && t.status !== statusFilter) return false;
    if (params.rombelId && rombelPerSiswa.get(t.siswaId) !== params.rombelId) {
      return false;
    }
    if (
      cari &&
      !t.siswa.nama.toLowerCase().includes(cari) &&
      !(t.siswa.nis ?? "").toLowerCase().includes(cari)
    ) {
      return false;
    }
    return true;
  });
  const pengajuanTampil = pengajuanList.filter((p) => {
    if (params.rombelId && rombelPerSiswa.get(p.siswaId) !== params.rombelId) {
      return false;
    }
    if (cari && !p.siswa.nama.toLowerCase().includes(cari)) return false;
    return true;
  });

  return (
    <div>
      <PageTitle
        title="Pembayaran SPP Demo / Manual per Kelas"
        description="DEMO/manual — bukan payment gateway dan tidak ada uang sungguhan yang berpindah lewat aplikasi. Wali/siswa mengajukan pembayaran dari portal (transfer manual, QRIS demo, VA demo berlabel DEMO); Bendahara/Admin/Kepala menyetujui atau menolak di sini. Persetujuan menerbitkan kwitansi dan mencatat kas."
      />
      <KeuanganNav />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />
      {!bisaTinjau ? (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Anda masuk lewat izin bantuan operator: data hanya dapat dilihat,
          pengajuan tidak dapat disetujui/ditolak oleh operator bantuan.
        </p>
      ) : null}
      {!uploadAktif ? (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Upload Berkas belum aktif: wali tetap dapat mengajukan pembayaran
          tanpa bukti dengan catatan wajib. Aktifkan entitlement Upload
          Berkas agar bukti bayar dapat dilampirkan.
        </p>
      ) : null}

      <Card>
        <h2 className="mb-3 font-semibold text-emerald-950">
          Ringkasan per Kelas{params.periode ? ` — ${params.periode}` : ""}
        </h2>
        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Kelas</th>
                <th className={thClass}>Total Tagihan</th>
                <th className={thClass}>Terbayar</th>
                <th className={thClass}>Tunggakan</th>
                <th className={thClass}>Pengajuan Menunggu</th>
              </tr>
            </thead>
            <tbody>
              {ringkasanList.length === 0 ? (
                <EmptyRow colSpan={5} text="Belum ada kelas/rombel." />
              ) : (
                ringkasanList.map((r) => (
                  <tr key={r.rombelId}>
                    <td className={tdClass}>
                      {r.rombelId !== "-" ? (
                        <Link
                          href={`/keuangan/pembayaran-demo?rombelId=${r.rombelId}${params.periode ? `&periode=${encodeURIComponent(params.periode)}` : ""}`}
                          className="font-medium text-emerald-800 underline"
                        >
                          {r.label}
                        </Link>
                      ) : (
                        r.label
                      )}
                    </td>
                    <td className={tdClass}>{formatRupiah(r.total)}</td>
                    <td className={tdClass}>{formatRupiah(r.terbayar)}</td>
                    <td className={tdClass}>
                      <strong className={r.tunggakan > 0 ? "text-red-700" : "text-emerald-800"}>
                        {formatRupiah(r.tunggakan)}
                      </strong>
                    </td>
                    <td className={tdClass}>
                      {r.menungguJumlah > 0
                        ? `${r.menungguJumlah} pengajuan · ${formatRupiah(r.menungguNominal)}`
                        : "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-6">
        <Card>
          <form method="get" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Field label="Kelas / Rombel">
              <select name="rombelId" defaultValue={params.rombelId ?? ""} className={inputClass}>
                <option value="">— Semua kelas —</option>
                {rombelList.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.tingkat.jenjang.kode} · {r.tingkat.nama} · {r.nama} ({r.tahunAjaran.nama})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status Tagihan">
              <select name="status" defaultValue={statusFilter ?? ""} className={inputClass}>
                <option value="">— Semua status —</option>
                {STATUS_TAGIHAN_LIST.filter((s) => s !== "BATAL").map((s) => (
                  <option key={s} value={s}>{STATUS_TAGIHAN_LABEL[s]}</option>
                ))}
              </select>
            </Field>
            <Field label="Bulan / Periode">
              <select name="periode" defaultValue={params.periode ?? ""} className={inputClass}>
                <option value="">— Semua periode —</option>
                {periodeRows.map((p) => (
                  <option key={p.periodeLabel} value={p.periodeLabel}>{p.periodeLabel}</option>
                ))}
              </select>
            </Field>
            <Field label="Status Pengajuan">
              <select name="statusPengajuan" defaultValue={statusPengajuanFilter ?? ""} className={inputClass}>
                <option value="">— Semua pengajuan —</option>
                {STATUS_PENGAJUAN_LIST.map((s) => (
                  <option key={s} value={s}>{STATUS_PENGAJUAN_LABEL[s]}</option>
                ))}
              </select>
            </Field>
            <Field label="Cari Siswa / NIS">
              <input name="cari" defaultValue={params.cari ?? ""} className={inputClass} placeholder="Nama siswa" />
            </Field>
            <div className="flex items-end">
              <button type="submit" className={buttonClass}>Terapkan Filter</button>
            </div>
          </form>
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <h2 className="mb-1 font-semibold text-emerald-950">
            Pengajuan Pembayaran ({pengajuanTampil.length})
          </h2>
          <p className="mb-3 text-sm text-slate-600">
            Setujui hanya setelah dana manual benar-benar diterima di luar
            aplikasi (atau untuk keperluan demo). QRIS/VA demo tidak
            memindahkan uang.
          </p>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Siswa & Kelas</th>
                  <th className={thClass}>Tagihan</th>
                  <th className={thClass}>Nominal & Metode</th>
                  <th className={thClass}>Bukti & Catatan</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {pengajuanTampil.length === 0 ? (
                  <EmptyRow colSpan={6} text="Belum ada pengajuan pembayaran untuk filter ini. Wali mengajukan dari Portal Saya." />
                ) : (
                  pengajuanTampil.map((p) => (
                    <tr key={p.id}>
                      <td className={tdClass}>
                        <span className="font-medium">{p.siswa.nama}</span>
                        <span className="block text-xs text-slate-500">
                          {labelRombel(rombelPerSiswa.get(p.siswaId))} · diajukan {p.pengaju.nama} · {formatTanggal(p.createdAt)}
                        </span>
                      </td>
                      <td className={tdClass}>
                        <Link href={`/keuangan/tagihan/${p.tagihan.id}`} className="font-medium text-emerald-800 underline">
                          {p.tagihan.jenisTagihan.nama}
                        </Link>
                        <span className="block text-xs text-slate-500">{p.tagihan.periodeLabel}</span>
                      </td>
                      <td className={tdClass}>
                        <strong>{formatRupiah(p.nominal)}</strong>
                        <span className="block text-xs text-slate-500">
                          {METODE_PENGAJUAN_LABEL[p.metode]}
                          {p.kodeDemo ? ` · ${p.kodeDemo}` : ""}
                        </span>
                      </td>
                      <td className={tdClass}>
                        {p.buktiBerkas ? (
                          uploadAktif ? (
                            <a href={`/api/berkas/${p.buktiBerkas.id}`} target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-800 underline">
                              Lihat bukti
                            </a>
                          ) : (
                            <span className="text-xs text-slate-500">Bukti terlampir (upload nonaktif)</span>
                          )
                        ) : (
                          <span className="text-xs text-slate-500">Tanpa bukti</span>
                        )}
                        {p.catatanPengaju ? (
                          <span className="mt-1 block max-w-xs whitespace-pre-line text-xs text-slate-600">
                            {p.catatanPengaju}
                          </span>
                        ) : null}
                      </td>
                      <td className={tdClass}>
                        <StatusBadge>{STATUS_PENGAJUAN_LABEL[p.status]}</StatusBadge>
                        {p.peninjau ? (
                          <span className="mt-1 block text-xs text-slate-500">
                            {p.peninjau.nama}
                            {p.ditinjauAt ? ` · ${formatTanggal(p.ditinjauAt)}` : ""}
                          </span>
                        ) : null}
                        {p.alasanTolak ? (
                          <span className="mt-1 block text-xs text-red-700">{p.alasanTolak}</span>
                        ) : null}
                        {p.pembayaran ? (
                          <Link href={`/keuangan/kwitansi/${p.pembayaran.id}`} className="mt-1 block text-xs font-medium text-emerald-800 underline">
                            Kwitansi {p.pembayaran.nomorKwitansi}
                          </Link>
                        ) : null}
                      </td>
                      <td className={`${tdClass} sel-aksi`}>
                        {p.status === "MENUNGGU" && bisaTinjau ? (
                          <div className="flex items-center gap-2">
                            <form action={setujuiPengajuanPembayaran}>
                              <input type="hidden" name="pengajuanId" value={p.id} />
                              <button type="submit" className="min-h-11 w-full rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-600 sm:min-h-0">
                                Setujui & Terbitkan Kwitansi
                              </button>
                            </form>
                            <form action={tolakPengajuanPembayaran} className="space-y-2">
                              <input type="hidden" name="pengajuanId" value={p.id} />
                              <input name="alasanTolak" required placeholder="Alasan tolak (wajib)" className={inputClass} />
                              <button type="submit" className="min-h-11 w-full rounded-xl border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 sm:min-h-0">
                                Tolak
                              </button>
                            </form>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">
            Tagihan Siswa per Kelas ({tagihanTampil.length})
          </h2>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Siswa</th>
                  <th className={thClass}>Kelas</th>
                  <th className={thClass}>Tagihan</th>
                  <th className={thClass}>Total</th>
                  <th className={thClass}>Terbayar</th>
                  <th className={thClass}>Sisa</th>
                  <th className={thClass}>Status</th>
                </tr>
              </thead>
              <tbody>
                {tagihanTampil.length === 0 ? (
                  <EmptyRow colSpan={7} text="Belum ada tagihan untuk filter ini." />
                ) : (
                  tagihanTampil.slice(0, 300).map((t) => (
                    <tr key={t.id}>
                      <td className={tdClass}>
                        <Link href={`/keuangan/tagihan/${t.id}`} className="font-medium text-emerald-800 underline">
                          {t.siswa.nama}
                        </Link>
                        {t.siswa.nis ? (
                          <span className="block text-xs text-slate-500">NIS {t.siswa.nis}</span>
                        ) : null}
                      </td>
                      <td className={tdClass}>{labelRombel(rombelPerSiswa.get(t.siswaId))}</td>
                      <td className={tdClass}>
                        {t.jenisTagihan.nama}
                        <span className="block text-xs text-slate-500">
                          {t.periodeLabel}
                          {t.jatuhTempo ? ` · jatuh tempo ${formatTanggal(t.jatuhTempo)}` : ""}
                        </span>
                      </td>
                      <td className={tdClass}>{formatRupiah(t.nominal - t.diskon)}</td>
                      <td className={tdClass}>{formatRupiah(totalTerbayar(t.pembayaran))}</td>
                      <td className={tdClass}>{formatRupiah(sisaTagihan(t))}</td>
                      <td className={tdClass}>
                        <StatusBadge>{STATUS_TAGIHAN_LABEL[t.status]}</StatusBadge>
                        {t.pengajuanPembayaran.some((p) => p.status === "MENUNGGU") ? (
                          <span className="mt-1 block text-xs font-medium text-amber-800">
                            Ada pengajuan menunggu
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
