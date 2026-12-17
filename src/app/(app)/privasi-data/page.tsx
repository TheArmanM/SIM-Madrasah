import { prisma } from "@/lib/prisma";
import { requireRole, STATUS_LANGGANAN_LABEL } from "@/lib/auth";
import { formatTanggal } from "@/lib/kegiatan";
import { labelRoleTema } from "@/lib/tema-tenant";
import { temaSatuanTenant } from "@/lib/tema-server";
import {
  batalkanHapusTenant,
  beriIzinBantuan,
  cabutIzinBantuan,
  mintaHapusTenant,
} from "@/app/actions/hybrid";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  StatusBadge,
  SuccessBanner,
} from "@/components/ui";

/**
 * Privasi & kepemilikan data tenant. Hanya Admin/Kepala sekolah/madrasah
 * (istilah mengikuti tema tenant).
 * Operator bantuan tidak dapat membuka halaman ini.
 */
export default async function PrivasiDataPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH"], {
    izinkanNonaktif: true,
    larangBantuan: true,
  });
  const { error, sukses } = await searchParams;
  const sekarang = new Date();
  const { tema, satuan } = await temaSatuanTenant(session.madrasahId);
  const Satuan =
    satuan === "madrasah"
      ? "Madrasah"
      : satuan === "sekolah"
        ? "Sekolah"
        : "Sekolah/Madrasah";
  const labelAdmin = labelRoleTema("ADMIN_MADRASAH", tema);
  const labelKepala = labelRoleTema("KEPALA_MADRASAH", tema);

  const [madrasah, operatorList, izinList] = await Promise.all([
    prisma.madrasah.findUnique({ where: { id: session.madrasahId } }),
    prisma.user.findMany({
      where: { isOperator: true, isAktif: true, deletedAt: null },
      select: { id: true, nama: true, email: true },
      orderBy: { nama: "asc" },
    }),
    prisma.izinAksesBantuan.findMany({
      where: { madrasahId: session.madrasahId },
      include: {
        operator: { select: { nama: true, email: true } },
        diberikanOleh: { select: { nama: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);
  if (!madrasah) return null;

  const izinAktif = izinList.filter(
    (i) => !i.dicabutAt && i.berakhirAt > sekarang,
  );

  return (
    <>
      <PageTitle
        title={`Privasi & Data ${Satuan}`}
        description={`Data ${satuan} ini milik ${satuan}. ${labelKepala} adalah otoritas tertinggi di dalam ${satuan}; operator platform tidak dapat membuka isi data tanpa izin bantuan sementara dari ${labelAdmin}/${labelKepala}.`}
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">Status Tenant</h2>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-slate-500">{Satuan}</dt>
              <dd className="break-words font-medium [overflow-wrap:anywhere]">
                {madrasah.nama} ({madrasah.slug})
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Status Langganan</dt>
              <dd>
                <StatusBadge>
                  {STATUS_LANGGANAN_LABEL[madrasah.statusLangganan]}
                </StatusBadge>
              </dd>
            </div>
            {madrasah.hapusDimintaAt && madrasah.hapusTerjadwalAt ? (
              <div>
                <dt className="text-slate-500">Permintaan Penghapusan</dt>
                <dd className="font-medium text-red-700">
                  Diminta {formatTanggal(madrasah.hapusDimintaAt)}; data
                  dipertahankan sampai {formatTanggal(madrasah.hapusTerjadwalAt)}.
                </dd>
              </div>
            ) : null}
          </dl>
          <h3 className="mt-6 mb-2 font-semibold text-emerald-950">
            Ekspor Seluruh Data
          </h3>
          <p className="mb-3 text-sm text-slate-600">
            Unduh seluruh data tenant dalam satu berkas JSON portabel (tanpa
            kata sandi). Ekspor tetap tersedia saat langganan nonaktif dan
            tercatat di audit log.
          </p>
          <a href="/api/ekspor/tenant" className={`${buttonClass} inline-flex`}>
            Unduh Ekspor Data (JSON)
          </a>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            <strong>Backup berkala:</strong> backup otomatis terjadwal belum
            tersedia, jadi unduh ekspor ini secara berkala (mis. tiap akhir
            bulan/semester) dan simpan di tempat aman milik {satuan}.{" "}
            <strong>Reset kata sandi:</strong> Admin mereset kata sandi
            staf/siswa/wali lewat menu Pengguna; bila Admin terkunci, hubungi
            Operator Platform untuk verifikasi dan bantuan pemulihan. Kata
            sandi tidak pernah dikirim lewat chat.
          </p>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">
            Izin Bantuan Operator
          </h2>
          <p className="mb-4 text-sm text-slate-600">
            Beri izin hanya bila {satuan} membutuhkan bantuan teknis. Izin
            berbatas waktu, dapat dicabut kapan saja, dan pemberian,
            pencabutan, serta pemakaiannya tercatat di audit log. Operator
            tidak dapat mengelola pengguna, mengekspor data, atau meminta
            penghapusan tenant.
          </p>
          {operatorList.length === 0 ? (
            <p className="text-sm text-slate-500">
              Belum ada akun operator platform yang terdaftar.
            </p>
          ) : (
            <form action={beriIzinBantuan} className="space-y-4">
              <Field label="Operator">
                <select name="operatorUserId" required className={inputClass}>
                  {operatorList.map((op) => (
                    <option key={op.id} value={op.id}>
                      {op.nama} ({op.email})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Durasi Izin">
                <select name="durasiJam" required className={inputClass} defaultValue="4">
                  <option value="1">1 jam</option>
                  <option value="4">4 jam</option>
                  <option value="24">24 jam</option>
                  <option value="72">3 hari</option>
                </select>
              </Field>
              <Field label="Alasan Bantuan">
                <input
                  name="alasan"
                  required
                  minLength={5}
                  placeholder="Contoh: membantu perbaikan data jadwal"
                  className={inputClass}
                />
              </Field>
              <button type="submit" className={buttonClass}>
                Beri Izin Bantuan
              </button>
            </form>
          )}

          {izinAktif.length > 0 ? (
            <div className="mt-6">
              <h3 className="mb-2 font-semibold text-emerald-950">Izin Aktif</h3>
              <ul className="space-y-3">
                {izinAktif.map((izin) => (
                  <li
                    key={izin.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-emerald-950">
                        {izin.operator.nama} ({izin.operator.email})
                      </p>
                      <p className="text-slate-600">
                        {izin.alasan} · sampai{" "}
                        {izin.berakhirAt.toLocaleString("id-ID", {
                          timeZone: "Asia/Jakarta",
                        })}{" "}
                        WIB · dipakai {izin.jumlahPemakaian}×
                      </p>
                    </div>
                    <form action={cabutIzinBantuan}>
                      <input type="hidden" name="izinId" value={izin.id} />
                      <button
                        type="submit"
                        className="min-h-10 rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-600"
                      >
                        Cabut Izin
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {izinList.length > 0 ? (
            <div className="mt-6">
              <h3 className="mb-2 font-semibold text-emerald-950">
                Riwayat Izin Terakhir
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {izinList.slice(0, 8).map((izin) => (
                  <li key={izin.id}>
                    {formatTanggal(izin.createdAt)} · {izin.operator.nama} ·{" "}
                    {izin.alasan} ·{" "}
                    {izin.dicabutAt
                      ? "dicabut"
                      : izin.berakhirAt > sekarang
                        ? "aktif"
                        : "berakhir"}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <h2 className="mb-3 font-semibold text-red-800">
            Penghapusan Tenant
          </h2>
          {madrasah.hapusDimintaAt && madrasah.hapusTerjadwalAt ? (
            <>
              <p className="mb-4 text-sm text-slate-700">
                Permintaan penghapusan sedang berjalan. Tenant nonaktif dan
                seluruh izin bantuan sudah dicabut. Data dipertahankan sampai{" "}
                <strong>{formatTanggal(madrasah.hapusTerjadwalAt)}</strong>;
                sebelum tanggal itu permintaan masih dapat dibatalkan. Sesudah
                tenggang lewat, operator hanya dapat menghapus permanen
                berdasarkan permintaan ini.
              </p>
              <form action={batalkanHapusTenant}>
                <button type="submit" className={buttonClass}>
                  Batalkan Permintaan Penghapusan
                </button>
              </form>
            </>
          ) : (
            <>
              <p className="mb-4 text-sm text-slate-700">
                Hanya {labelAdmin}/{labelKepala} yang dapat meminta penghapusan.
                Tenant langsung nonaktif, izin bantuan dicabut, dan data
                dipertahankan selama masa tenggang 30 hari untuk ekspor atau
                pembatalan. Operator tidak dapat menghapus tenant sepihak.
                Unduh ekspor data terlebih dahulu sebelum meminta hapus.
              </p>
              <form action={mintaHapusTenant} className="grid gap-4 md:grid-cols-3">
                <Field label="Kata Sandi Anda">
                  <input
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    className={inputClass}
                  />
                </Field>
                <Field label={`Ketik slug untuk konfirmasi: ${madrasah.slug}`}>
                  <input
                    name="konfirmasiSlug"
                    required
                    placeholder={madrasah.slug}
                    className={inputClass}
                  />
                </Field>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="min-h-11 w-full rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-600"
                  >
                    Minta Hapus Tenant
                  </button>
                </div>
              </form>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
