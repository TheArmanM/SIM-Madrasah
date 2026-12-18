import type { Metadata } from "next";
import { LandingSekolah } from "@/components/landing-sekolah";

export const metadata: Metadata = {
  title: "SIM Sekolah — Sistem Informasi Manajemen Sekolah & Madrasah",
  description:
    "SIM Sekolah untuk SD, SMP, SMA, SMK dan madrasah RA, MI, MTs, MA/MAK: PPDB, absensi, SPP, nilai/rapor, dan portal wali. Promo Rp148.000/bulan untuk 5 pertama, terkunci selama berlangganan tanpa putus; harga normal Rp248.000/bulan.",
};

export default function Beranda() {
  return <LandingSekolah />;
}
