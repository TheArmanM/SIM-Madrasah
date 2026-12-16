import Link from "next/link";
import { getSession, validasiTenant } from "@/lib/auth";
import { Card, PageTitle } from "@/components/ui";

export default async function LanggananNonaktifPage() {
  const mentah = await getSession();
  const hasil = mentah?.madrasahId ? await validasiTenant(mentah) : null;
  const bisaPrivasi =
    hasil &&
    (hasil.session.role === "ADMIN_MADRASAH" ||
      hasil.session.role === "KEPALA_MADRASAH") &&
    !hasil.session.aksesBantuanId;

  return (
    <>
      <PageTitle
        title="Langganan Nonaktif"
        description="Akses operasional madrasah sedang dinonaktifkan. Data madrasah tidak dihapus."
      />
      <Card>
        <p className="text-sm leading-relaxed text-slate-700">
          {hasil?.penghapusanDiminta
            ? "Madrasah ini sedang dalam masa tenggang permintaan penghapusan data. Admin/Kepala Madrasah masih dapat mengekspor data atau membatalkan permintaan penghapusan dari halaman Privasi & Data Madrasah."
            : "Status langganan madrasah ini nonaktif. Hubungi operator platform untuk pengaktifan kembali. Admin/Kepala Madrasah tetap dapat mengekspor seluruh data tenant dari halaman Privasi & Data Madrasah."}
        </p>
        {bisaPrivasi ? (
          <Link
            href="/privasi-data"
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            Buka Privasi &amp; Data Madrasah
          </Link>
        ) : null}
      </Card>
    </>
  );
}
