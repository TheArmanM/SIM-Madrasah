import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { brandDariHost } from "@/lib/host-brand";
import {
  satuanTenant,
  temaDariJenjang,
  type TemaTenant,
} from "@/lib/tema-tenant";

export interface TemaSatuan {
  tema: TemaTenant;
  satuan: string;
  kodeAktif: string[];
}

/** Tema + satuan tenant aktif, di-cache per request. */
export const temaSatuanTenant = cache(
  async (madrasahId: string): Promise<TemaSatuan> => {
    const [hostBrand, jenjang] = await Promise.all([
      brandDariHost(),
      prisma.jenjang.findMany({
        where: { madrasahId, isAktif: true },
        select: { kode: true },
      }),
    ]);
    const kodeAktif = jenjang.map((j) => j.kode);
    return {
      tema: temaDariJenjang(kodeAktif, hostBrand),
      satuan: satuanTenant(kodeAktif, hostBrand),
      kodeAktif,
    };
  },
);
