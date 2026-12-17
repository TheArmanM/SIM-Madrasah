import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getTahunAjaranAktif } from "@/lib/konteks";
import { prisma } from "@/lib/prisma";
import { temaSatuanTenant } from "@/lib/tema-server";
import {
  isJenisImpor,
  JENIS_IMPOR_LIST,
  TEMPLATE_IMPOR,
  type JenisImpor,
} from "@/lib/impor-data";
import { FormImporData } from "@/components/impor-data-ui";
import {
  Card,
  PageTitle,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

/**
 * Impor data master dari CSV/XLSX — Admin tenant saja, operator bantuan
 * ditolak (pola aksi admin sensitif). Istilah mengikuti tema tenant
 * (sekolah/madrasah/sekolah-madrasah) lewat temaSatuanTenant.
 */
export default async function ImporDataPage({
  searchParams,
}: {
  searchParams: Promise<{ jenis?: string }>;
}) {
  const session = await requireRole(["ADMIN_MADRASAH"], { larangBantuan: true });
  const { jenis: jenisMentah } = await searchParams;
  const jenis: JenisImpor = isJenisImpor(jenisMentah) ? jenisMentah : "siswa";
  const info = JENIS_IMPOR_LIST.find((j) => j.jenis === jenis) ?? JENIS_IMPOR_LIST[0];

  const [{ satuan }, tahunAktif, jenjangAktif] = await Promise.all([
    temaSatuanTenant(session.madrasahId),
    getTahunAjaranAktif(session.madrasahId),
    prisma.jenjang.findMany({
      where: { madrasahId: session.madrasahId, isAktif: true, deletedAt: null },
      orderBy: { urutan: "asc" },
      select: { kode: true, nama: true },
    }),
  ]);

  return (
    <>
      <PageTitle
        title="Impor Data"
        description={`Impor data siswa, guru, rombel, dan mata pelajaran ${satuan} ini dari berkas CSV/XLSX. Data lama yang kuncinya sama akan diperbarui, tidak dihapus; sel kosong tidak mengubah nilai lama.`}
      />

      <nav aria-label="Jenis data impor" className="mb-4 flex flex-wrap gap-2">
        {JENIS_IMPOR_LIST.map((j) => (
          <Link
            key={j.jenis}
            href={`/impor-data?jenis=${j.jenis}`}
            aria-current={j.jenis === jenis ? "page" : undefined}
            className={
              j.jenis === jenis
                ? "rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-900 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-emerald-900/20"
                : "rounded-xl border border-emerald-700/40 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50"
            }
          >
            {j.label}
          </Link>
        ))}
      </nav>

      <div className="mb-4 grid gap-4 sm:mb-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-semibold">1. Unduh template {info.label}</h2>
          <p className="mb-3 text-sm leading-6 text-slate-600">{info.deskripsi}</p>
          <a
            href={`/api/impor/template?jenis=${jenis}`}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-700 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
          >
            Unduh Template CSV {info.label}
          </a>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            Template berisi baris header saja. Buka di Excel/Google Sheets,
            isi datanya, lalu simpan sebagai CSV atau XLSX. Urutan yang
            disarankan: rombel terlebih dahulu, lalu guru/mata pelajaran,
            terakhir siswa (agar penempatan rombel siswa ditemukan).
          </p>
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold">Kondisi {satuan} ini</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-700">
            <li>
              Tahun ajaran aktif:{" "}
              {tahunAktif ? (
                <strong>{tahunAktif.nama}</strong>
              ) : (
                <span className="font-semibold text-red-700">
                  belum ada — impor rombel dan penempatan rombel siswa belum
                  bisa dilakukan
                </span>
              )}
            </li>
            <li>
              Jenjang aktif:{" "}
              {jenjangAktif.length > 0
                ? jenjangAktif.map((j) => `${j.kode} (${j.nama})`).join(", ")
                : "belum dikonfirmasi operator"}
            </li>
            <li>
              Batas berkas 2 MB, maks 1.000 baris data per impor. Formula
              Excel dan tautan eksternal ditolak; simpan nilai sebagai
              teks/angka biasa.
            </li>
          </ul>
        </Card>
      </div>

      <div className="mb-4 sm:mb-6">
        <FormImporData
          key={jenis}
          jenis={jenis}
          labelJenis={info.label}
          pathMaster={info.pathMaster}
        />
      </div>

      <Card>
        <h2 className="mb-3 font-semibold">Panduan Kolom {info.label}</h2>
        <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>Kolom</th>
                <th className={thClass}>Wajib</th>
                <th className={thClass}>Contoh</th>
                <th className={thClass}>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {TEMPLATE_IMPOR[jenis].map((kolom) => (
                <tr key={kolom.kunci}>
                  <td className={`${tdClass} font-medium`}>{kolom.label}</td>
                  <td className={tdClass}>{kolom.wajib ? "Wajib" : "Opsional"}</td>
                  <td className={tdClass}>{kolom.contoh}</td>
                  <td className={tdClass}>{kolom.keterangan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
