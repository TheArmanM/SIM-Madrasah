export type HostBrand = "sekolah" | "madrasah";

/**
 * Brand publik tunggal: SIM Sekolah. Domain lama SIM Madrasah
 * di-redirect ke SIM Sekolah di proxy, jadi halaman publik/auth
 * selalu identitas SIM Sekolah biru. Tema di dalam aplikasi tetap
 * mengikuti jenjang tenant (madrasah boleh emerald).
 */
export async function brandDariHost(): Promise<HostBrand> {
  return "sekolah";
}
