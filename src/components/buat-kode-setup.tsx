"use client";

import { useActionState, useRef, useState } from "react";
import { buatKodeSetupAwal, type HasilKodeSetup } from "@/app/actions/setup-awal";
import { buttonClass } from "@/components/ui";

const awal: HasilKodeSetup = {};

/**
 * Tombol membuat kode setup sekali pakai. Kode hanya tampil di sesi
 * Admin/Kepala yang membuatnya, untuk dimasukkan di domain aplikasi.
 */
export function BuatKodeSetup() {
  const [hasil, action, pending] = useActionState(() => buatKodeSetupAwal(), awal);
  const [tersalin, setTersalin] = useState(false);
  const terkirim = useRef(false);

  async function salin() {
    if (!hasil.kode) return;
    try {
      await navigator.clipboard.writeText(hasil.kode);
      setTersalin(true);
    } catch {
      setTersalin(false);
    }
  }

  return (
    <div className="space-y-3">
      <form
        action={action}
        onSubmit={(e) => {
          // Klik ganda tidak boleh membuat kode kedua yang membatalkan
          // kode yang sedang ditampilkan. Muat ulang halaman untuk
          // membuat kode baru setelah kode ini kedaluwarsa.
          if (terkirim.current) {
            e.preventDefault();
            return;
          }
          terkirim.current = true;
        }}
      >
        <button
          type="submit"
          disabled={pending || Boolean(hasil.kode)}
          className={buttonClass}
        >
          {pending
            ? "Membuat kode…"
            : hasil.kode
              ? "Kode Sudah Dibuat"
              : "Buat Kode Setup Sekali Pakai"}
        </button>
      </form>
      {hasil.error ? (
        <p className="text-sm font-medium text-red-700">{hasil.error}</p>
      ) : null}
      {hasil.kode ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-3">
          <p className="text-sm font-semibold text-amber-950">
            Kode setup sekali pakai (berlaku 15 menit):
          </p>
          <code className="mt-2 block break-all rounded bg-white px-2 py-2 font-mono text-base text-amber-950 select-all">
            {hasil.kode}
          </code>
          <button
            type="button"
            onClick={salin}
            className="mt-2 rounded-lg border border-amber-700 px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
          >
            {tersalin ? "Tersalin" : "Salin Kode"}
          </button>
          <p className="mt-2 text-xs text-amber-900">
            Masukkan kode ini di halaman /setup-awal pada domain aplikasi
            (app.sim-madrasah.my.id), lalu isi kata sandi operator dan admin
            demo di sana. Kode hangus setelah dipakai, setelah 15 menit,
            atau setelah operator terbentuk. Membuat kode baru membatalkan
            kode sebelumnya.
          </p>
        </div>
      ) : null}
    </div>
  );
}
