import { prisma } from "@/lib/prisma";
import { responsCsv, sesiEkspor } from "@/lib/csv";
import { ROLE_LIHAT_KEUANGAN, sisaTagihan, STATUS_TAGIHAN_LABEL, totalTerbayar } from "@/lib/keuangan";

export async function GET(): Promise<Response> {
  const sesi = await sesiEkspor(ROLE_LIHAT_KEUANGAN);
  if (sesi instanceof Response) return sesi;

  const daftar = await prisma.tagihan.findMany({
    where: { madrasahId: sesi.madrasahId },
    orderBy: [{ createdAt: "desc" }],
    include: {
      siswa: {
        include: {
          penempatanSiswa: {
            orderBy: { createdAt: "desc" }, take: 1,
            include: { rombel: true },
          },
        },
      },
      jenisTagihan: true,
      tahunAjaran: true,
      pembayaran: true,
    },
  });

  const baris: (string | number | null)[][] = [
    ["Nama Siswa", "NIS", "Rombel", "Jenis Tagihan", "Periode", "Tahun Ajaran", "Nominal (Rp)", "Diskon (Rp)", "Terbayar (Rp)", "Sisa (Rp)", "Status", "Jatuh Tempo"],
    ...daftar.map((t) => [
      t.siswa.nama, t.siswa.nis,
      t.siswa.penempatanSiswa[0]?.rombel.nama ?? null,
      t.jenisTagihan.nama, t.periodeLabel, t.tahunAjaran.nama,
      t.nominal, t.diskon, totalTerbayar(t.pembayaran),
      sisaTagihan(t), STATUS_TAGIHAN_LABEL[t.status],
      t.jatuhTempo ? t.jatuhTempo.toISOString().slice(0, 10) : null,
    ]),
  ];
  return responsCsv("data-tagihan.csv", baris);
}
