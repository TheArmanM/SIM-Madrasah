import { headers } from "next/headers";

export type HostBrand = "sekolah" | "madrasah";

/** Brand ditentukan host: domain madrasah = segmen Islami, selain itu brand utama general. */
export async function brandDariHost(): Promise<HostBrand> {
  const headerList = await headers();
  const host = (headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "")
    .toLowerCase()
    .split(":")[0];
  return host === "sim-madrasah.my.id" || host === "app.sim-madrasah.my.id"
    ? "madrasah"
    : "sekolah";
}
