"use client";

import { useState } from "react";
import { Field, inputClass } from "@/components/ui";

/**
 * Pasangan field kata sandi + konfirmasi untuk form setup awal, lengkap
 * dengan tombol Lihat/Sembunyikan di tiap field dan tombol Buat Sandi Kuat.
 * Sandi dibuat di browser memakai crypto.getRandomValues dan, setelah
 * dibuat, langsung tampil terbaca jelas di kedua field (bukan titik-titik)
 * agar pemilik akun dapat menyalin dan memeriksa tanpa menebak salah
 * ketik. Sandi tidak dikirim ke chat/log.
 */
export function SetupPasswordPair({
  label,
  labelKonfirmasi,
  name,
  konfirmasiName,
  generatorLabel,
}: {
  label: string;
  labelKonfirmasi: string;
  name: string;
  konfirmasiName: string;
  generatorLabel: string;
}) {
  const [sandi, setSandi] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [lihatSandi, setLihatSandi] = useState(false);
  const [lihatKonfirmasi, setLihatKonfirmasi] = useState(false);
  const [tersalin, setTersalin] = useState(false);

  function buatSandi() {
    const hurufBesar = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const hurufKecil = "abcdefghijkmnpqrstuvwxyz";
    const angka = "23456789";
    const simbol = "!@#$%^&*()-_=+";
    const semua = hurufBesar + hurufKecil + angka + simbol;
    const acak = (maks: number) => {
      const buf = new Uint32Array(1);
      const batas = Math.floor(0xffffffff / maks) * maks;
      do {
        crypto.getRandomValues(buf);
      } while (buf[0] >= batas);
      return buf[0] % maks;
    };
    const pilih = (sumber: string) => sumber[acak(sumber.length)];
    const karakter = [
      pilih(hurufBesar),
      pilih(hurufKecil),
      pilih(angka),
      pilih(simbol),
    ];
    while (karakter.length < 20) karakter.push(pilih(semua));
    for (let i = karakter.length - 1; i > 0; i--) {
      const j = acak(i + 1);
      [karakter[i], karakter[j]] = [karakter[j], karakter[i]];
    }
    const hasil = karakter.join("");
    setSandi(hasil);
    setKonfirmasi(hasil);
    // Tampilkan terbaca jelas agar dapat diperiksa/disalin tanpa menebak.
    setLihatSandi(true);
    setLihatKonfirmasi(true);
    setTersalin(false);
  }

  async function salin() {
    if (!sandi) return;
    try {
      await navigator.clipboard.writeText(sandi);
      setTersalin(true);
    } catch {
      setTersalin(false);
    }
  }

  const tombolLihatClass =
    "shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50";

  return (
    <>
      <Field label={label}>
        <span className="flex items-stretch gap-2">
          <input
            name={name}
            type={lihatSandi ? "text" : "password"}
            required
            minLength={12}
            autoComplete="new-password"
            value={sandi}
            onChange={(e) => {
              setSandi(e.target.value);
              setTersalin(false);
            }}
            className={`${inputClass} font-mono`}
          />
          <button
            type="button"
            onClick={() => setLihatSandi((v) => !v)}
            aria-pressed={lihatSandi}
            className={tombolLihatClass}
          >
            {lihatSandi ? "Sembunyikan" : "Lihat"}
          </button>
        </span>
      </Field>
      <Field label={labelKonfirmasi}>
        <span className="flex items-stretch gap-2">
          <input
            name={konfirmasiName}
            type={lihatKonfirmasi ? "text" : "password"}
            required
            minLength={12}
            autoComplete="new-password"
            value={konfirmasi}
            onChange={(e) => setKonfirmasi(e.target.value)}
            className={`${inputClass} font-mono`}
          />
          <button
            type="button"
            onClick={() => setLihatKonfirmasi((v) => !v)}
            aria-pressed={lihatKonfirmasi}
            className={tombolLihatClass}
          >
            {lihatKonfirmasi ? "Sembunyikan" : "Lihat"}
          </button>
        </span>
      </Field>
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={buatSandi}
            className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
          >
            Buat Sandi Kuat {generatorLabel}
          </button>
          {sandi ? (
            <button
              type="button"
              onClick={salin}
              className="rounded-lg border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              {tersalin ? "Tersalin" : "Salin Sandi"}
            </button>
          ) : null}
        </div>
        {sandi ? (
          <>
            <code className="mt-2 block break-all rounded bg-white px-2 py-2 font-mono text-base tracking-wide text-emerald-950 select-all">
              {sandi}
            </code>
            <p className="mt-1 text-xs text-emerald-900">
              Sandi di atas tampil terbaca jelas dan sudah terisi sama di
              kedua field. Salin/simpan di tempat aman sebelum menekan tombol
              setup. Sandi hanya tampil di form ini dan dapat diganti nanti
              lewat menu Akun Saya setelah login.
            </p>
          </>
        ) : (
          <p className="mt-1 text-xs text-emerald-900">
            Klik untuk membuat sandi kuat 20 karakter. Sandi langsung tampil
            terbaca jelas di sini dan di kedua field agar dapat kamu periksa
            dan simpan, tanpa titik-titik.
          </p>
        )}
      </div>
    </>
  );
}
