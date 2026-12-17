// Aturan murni CBT/LMS agar dapat diuji unit.
export function acakDeterministik<T>(items: T[], benih: string): T[] {
  let h = 2166136261;
  for (const c of benih) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const hasil = [...items];
  for (let i = hasil.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    const j = Math.abs(h) % (i + 1);
    [hasil[i], hasil[j]] = [hasil[j], hasil[i]];
  }
  return hasil;
}
export function nilaiPilihanGanda(jawaban: string, kunci: string | null, poin: number): number {
  return kunci !== null && jawaban.trim() === kunci.trim() ? poin : 0;
}
export function ujianBisaDikerjakan(skrg: Date, mulai: Date, selesai: Date): boolean {
  return skrg >= mulai && skrg <= selesai;
}
export function batasPengerjaan(mulaiPengerjaan: Date, durasiMenit: number, selesaiUjian: Date): Date {
  return new Date(Math.min(mulaiPengerjaan.getTime() + durasiMenit * 60000, selesaiUjian.getTime()));
}
/** Nomor soal (1-based) yang jawabannya masih kosong. */
export function nomorSoalKosong(soalIds: string[], jawaban: Record<string, string>): number[] {
  return soalIds.flatMap((id, i) => ((jawaban[id] ?? "").trim() === "" ? [i + 1] : []));
}
/** Sisa waktu mm:ss, atau hh:mm:ss bila >= 1 jam. Negatif dianggap 00:00. */
export function formatSisaWaktu(sisaMs: number): string {
  const totalDetik = Math.max(0, Math.ceil(sisaMs / 1000));
  const jam = Math.floor(totalDetik / 3600);
  const menit = Math.floor((totalDetik % 3600) / 60);
  const detik = totalDetik % 60;
  const mm = String(menit).padStart(2, "0");
  const ss = String(detik).padStart(2, "0");
  return jam > 0 ? `${jam}:${mm}:${ss}` : `${mm}:${ss}`;
}
