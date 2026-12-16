import { createHash, randomBytes } from "node:crypto";

/** Umur kode bootstrap setup awal: 15 menit, sekali pakai. */
export const KODE_SETUP_MENIT = 15;

export function buatKodeSetupMentah(): string {
  // 32 byte acak, aman ditebak; format mudah disalin antar domain.
  return `setup-${randomBytes(32).toString("base64url")}`;
}

export function hashKodeSetup(kode: string): string {
  return createHash("sha256").update(kode.trim()).digest("hex");
}
