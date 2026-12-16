import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { requireFitur } from "@/lib/fitur";
import {
  STATUS_DOMAIN_LABEL,
  instruksiDns,
} from "@/lib/domain-khusus";
import { pathLandingPublik } from "@/lib/landing-madrasah";
import {
  ajukanDomainKhusus,
  periksaDnsDomainTenant,
  tandaiDnsDipasang,
} from "@/app/actions/domain-khusus";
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

// Domain Khusus tenant (fondasi): Admin/Kepala mengajukan domain
// milik madrasah, memasang record TXT bukti kepemilikan, dan
// memeriksa DNS. Operator memverifikasi dari konsol operator dan
// tidak mengubah isi landing. Domain baru melayani pengunjung
// setelah TXT terverifikasi, custom domain ditambahkan manual di
// Vercel oleh operator, dan routing host diaktifkan.

const tombolKedua =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50";

export default async function DomainKhususPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireRole(["ADMIN_MADRASAH", "KEPALA_MADRASAH"]);
  await requireFitur(session.madrasahId, "DOMAIN_KHUSUS");
  const params = await searchParams;
  const bisaKelola = !session.aksesBantuanId;

  const [madrasah, domainList] = await Promise.all([
    prisma.madrasah.findUnique({
      where: { id: session.madrasahId },
      select: { nama: true, slug: true },
    }),
    prisma.domainKhususMadrasah.findMany({
      where: { madrasahId: session.madrasahId },
      orderBy: { createdAt: "desc" },
      include: {
        diajukanOleh: { select: { nama: true } },
        ditinjauOleh: { select: { nama: true } },
      },
    }),
  ]);

  return (
    <>
      <PageTitle
        title="Domain Khusus"
        description="Ajukan alamat domain milik madrasah sendiri (mis. madrasah.sch.id) untuk landing page dan PPDB. Kepemilikan dibuktikan lewat record DNS TXT, lalu operator platform memverifikasinya."
      />
      <ErrorBanner message={params.error} />
      <SuccessBanner message={params.sukses} />

      <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
        <p className="font-semibold">Status fondasi — baca dulu</p>
        <p>
          Pengajuan, instruksi DNS TXT, pemeriksaan DNS, dan verifikasi
          operator sudah berjalan. Domain khusus{" "}
          <strong>belum melayani pengunjung</strong> sampai tiga langkah
          selesai: (1) record TXT terverifikasi, (2) operator menambahkan
          domain ini secara manual sebagai custom domain di Vercel dan
          memberi tahu target CNAME/A yang persis, (3) routing host
          diaktifkan operator. Selama itu alamat publik madrasah tetap{" "}
          <Link
            href={madrasah ? pathLandingPublik(madrasah.slug) : "#"}
            className="font-semibold underline"
          >
            {madrasah ? pathLandingPublik(madrasah.slug) : "landing madrasah"}
          </Link>{" "}
          di domain platform. Jangan mengubah record CNAME/A domain Anda
          sebelum operator mengonfirmasi targetnya.
        </p>
      </div>

      {bisaKelola ? (
        <Card className="mb-6">
          <h2 className="mb-2 font-semibold text-emerald-950">
            Ajukan Domain
          </h2>
          {domainList.length === 0 ? (
            <p className="mb-3 text-sm text-slate-600">
              Belum ada domain yang diajukan — madrasah ini siap mengajukan
              domain khususnya. Gunakan domain yang benar-benar dimiliki
              madrasah; kepemilikan akan dibuktikan lewat DNS TXT.
            </p>
          ) : null}
          <form
            action={ajukanDomainKhusus}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1">
              <Field label="Domain milik madrasah">
                <input
                  name="domain"
                  required
                  placeholder="mis. mtscontoh.sch.id"
                  autoComplete="off"
                  inputMode="url"
                  className={inputClass}
                />
              </Field>
            </div>
            <button type="submit" className={buttonClass}>
              Ajukan Domain
            </button>
          </form>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Maksimal 3 domain aktif per madrasah. Domain platform,
            subdomainnya, dan alamat vercel.app tidak dapat diajukan.
          </p>
        </Card>
      ) : (
        <p className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          Anda melihat halaman ini lewat izin bantuan operator; pengelolaan
          domain khusus hanya oleh Admin/Kepala Madrasah.
        </p>
      )}

      <div className="space-y-4">
        {domainList.map((d) => {
          const instruksi = instruksiDns(d.domain, d.tokenVerifikasi);
          const menunggu =
            d.status === "DIAJUKAN" || d.status === "MENUNGGU_DNS";
          return (
            <Card key={d.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="min-w-0 break-all font-semibold text-emerald-950">
                  {d.domain}
                </h2>
                <StatusBadge>{STATUS_DOMAIN_LABEL[d.status]}</StatusBadge>
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Diajukan {d.diajukanOleh?.nama ? `oleh ${d.diajukanOleh.nama} ` : ""}
                pada{" "}
                {d.createdAt.toLocaleDateString("id-ID", {
                  timeZone: "Asia/Jakarta",
                })}
                {d.verifiedAt
                  ? ` · Terverifikasi ${d.verifiedAt.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })}`
                  : ""}
                {d.ditinjauOleh?.nama
                  ? ` · Ditinjau ${d.ditinjauOleh.nama}`
                  : ""}
              </p>
              {d.catatan ? (
                <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  Catatan operator: {d.catatan}
                </p>
              ) : null}
              {d.hasilCekTerakhir ? (
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Pemeriksaan DNS terakhir
                  {d.terakhirDicekAt
                    ? ` (${d.terakhirDicekAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB)`
                    : ""}
                  : {d.hasilCekTerakhir}
                </p>
              ) : null}

              {menunggu && bisaKelola ? (
                <div className="mt-4 space-y-3 rounded-2xl border border-emerald-900/[0.07] bg-emerald-50/40 p-3.5">
                  <h3 className="text-sm font-bold text-emerald-950">
                    Instruksi DNS — bukti kepemilikan
                  </h3>
                  <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-slate-700">
                    <li>
                      Di pengelola DNS domain Anda, buat record{" "}
                      <strong>TXT</strong> berikut (salin persis):
                      <code className="mt-1 block select-text break-all rounded-lg bg-white px-2.5 py-2 font-mono text-xs text-slate-800">
                        Nama: {instruksi.txt.nama}
                        <br />
                        Nilai: {instruksi.txt.nilai}
                      </code>
                    </li>
                    <li>
                      Tunggu propagasi DNS (dapat memakan waktu beberapa
                      menit sampai beberapa jam), lalu tekan{" "}
                      <strong>Periksa DNS</strong>.
                    </li>
                    <li>
                      Bila TXT cocok, operator platform memverifikasi
                      domain ini dari konsol operator.
                    </li>
                  </ol>
                  {instruksi.catatan.map((c) => (
                    <p key={c} className="text-xs leading-5 text-slate-500">
                      {c}
                    </p>
                  ))}
                  <div className="flex flex-wrap gap-2">
                    {d.status === "DIAJUKAN" ? (
                      <form action={tandaiDnsDipasang}>
                        <input type="hidden" name="domainId" value={d.id} />
                        <button type="submit" className={tombolKedua}>
                          Tandai TXT Sudah Dipasang
                        </button>
                      </form>
                    ) : null}
                    <form action={periksaDnsDomainTenant}>
                      <input type="hidden" name="domainId" value={d.id} />
                      <button type="submit" className={buttonClass}>
                        Periksa DNS
                      </button>
                    </form>
                  </div>
                </div>
              ) : null}

              {d.status === "TERVERIFIKASI" ? (
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Kepemilikan domain terbukti. Operator platform masih
                  perlu menambahkan domain ini sebagai custom domain di
                  Vercel, memberi tahu target CNAME/A yang persis untuk
                  dipasang di DNS Anda, dan mengaktifkan routing host
                  sebelum domain ini melayani landing/PPDB madrasah.
                </p>
              ) : null}
            </Card>
          );
        })}
        {domainList.length === 0 && !bisaKelola ? (
          <Card>
            <p className="text-sm text-slate-600">
              Belum ada domain khusus yang diajukan madrasah ini.
            </p>
          </Card>
        ) : null}
      </div>
    </>
  );
}
