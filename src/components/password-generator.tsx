"use client";

import { useState } from "react";

/**
 * Tombol Buat Sandi Kuat untuk form setup awal.
 * Sandi dibuat di browser memakai crypto.getRandomValues, ditampilkan
 * hanya di form ini agar dapat disalin/disimpan pemilik akun, dan tidak
 * dikirim ke chat/log. Nilai yang sama diisikan ke field kata sandi dan
 * konfirmasinya.
 */
export function PasswordGenerator({
  fieldId,
  konfirmasiId,
  label,
}: {
  fieldId: string;
  konfirmasiId: string;
  label: string;
}) {
  const [sandi, setSandi] = useState("");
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
    setTersalin(false);
    for (const id of [fieldId, konfirmasiId]) {
      const el = document.getElementById(id);
      if (el instanceof HTMLInputElement) {
        el.value = hasil;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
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

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={buatSandi}
          className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-900"
        >
          Buat Sandi Kuat {label}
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
          <code className="mt-2 block break-all rounded bg-white px-2 py-2 font-mono text-sm text-emerald-950">
            {sandi}
          </code>
          <p className="mt-1 text-xs text-emerald-900">
            Simpan sandi ini di tempat aman sebelum menekan tombol setup.
            Sandi hanya tampil di form ini dan dapat diganti nanti lewat
            menu Akun Saya setelah login.
          </p>
        </>
      ) : (
        <p className="mt-1 text-xs text-emerald-900">
          Klik untuk membuat sandi kuat 20 karakter. Sandi tampil di sini
          agar dapat kamu simpan, lalu terisi otomatis ke kedua field.
        </p>
      )}
    </div>
  );
}
