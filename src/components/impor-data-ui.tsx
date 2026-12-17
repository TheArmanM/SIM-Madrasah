"use client";

import { useActionState } from "react";
import Link from "next/link";
import { prosesImporData, type StateImporData } from "@/app/actions/impor-data";
import type { JenisImpor } from "@/lib/impor-data";
import {
  buttonClass,
  Card,
  ErrorBanner,
  inputClass,
  labelClass,
  StatusBadge,
  SuccessBanner,
  tableClass,
  tdClass,
  thClass,
} from "@/components/ui";

const MAKS_BARIS_TAMPIL = 300;

export function FormImporData({
  jenis,
  labelJenis,
  pathMaster,
}: {
  jenis: JenisImpor;
  labelJenis: string;
  pathMaster: string;
}) {
  const awal: StateImporData = { tahap: "awal", jenis };
  const [state, action, pending] = useActionState(prosesImporData, awal);

  const barisError = state.baris?.filter((b) => !b.valid) ?? [];
  const barisValid = state.baris?.filter((b) => b.valid) ?? [];
  // Error ditampilkan lebih dulu agar mudah diperbaiki; sisanya dibatasi.
  const barisTampil = [...barisError, ...barisValid].slice(0, MAKS_BARIS_TAMPIL);
  const barisTersembunyi = (state.baris?.length ?? 0) - barisTampil.length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <ErrorBanner message={state.pesanError} />
      {state.tahap === "selesai" && state.hasil ? (
        <SuccessBanner
          message={`Impor ${labelJenis.toLowerCase()} selesai: ${state.hasil.dibuat} data baru, ${state.hasil.diperbarui} data diperbarui${state.hasil.gagal > 0 ? `, ${state.hasil.gagal} baris gagal disimpan` : ""}.`}
        />
      ) : null}

      <Card>
        <h2 className="mb-1 font-semibold">Unggah berkas {labelJenis}</h2>
        <p className="mb-4 text-sm leading-6 text-slate-600">
          Format CSV atau XLSX, maks 2 MB dan 1.000 baris data. Berkas dibaca
          untuk pratinjau terlebih dahulu — belum ada data yang disimpan
          sampai Anda menekan tombol impor.
        </p>
        <form action={action} className="space-y-4">
          <input type="hidden" name="jenis" value={jenis} />
          {state.tahap === "pratinjau" && state.payload ? (
            <>
              <input type="hidden" name="payload" value={state.payload} />
              <input type="hidden" name="namaBerkas" value={state.namaBerkas ?? ""} />
            </>
          ) : null}
          <div>
            <label htmlFor="berkas-impor" className={labelClass}>
              Berkas CSV/XLSX
            </label>
            <input
              id="berkas-impor"
              name="berkas"
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className={inputClass}
            />
            {state.namaBerkas ? (
              <p className="mt-1.5 text-xs text-slate-500">
                Berkas terakhir dibaca: {state.namaBerkas}. Pilih berkas lain
                lalu pratinjau lagi bila ingin mengganti.
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              name="intent"
              value="pratinjau"
              disabled={pending}
              className={buttonClass}
            >
              {pending ? "Memproses…" : "Pratinjau & Validasi"}
            </button>
            {state.tahap === "pratinjau" && state.ringkasan && state.ringkasan.valid > 0 ? (
              <button
                type="submit"
                name="intent"
                value="impor"
                disabled={pending}
                className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-amber-600/20 transition duration-300 hover:-translate-y-px hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:pointer-events-none disabled:opacity-60"
              >
                {pending
                  ? "Mengimpor…"
                  : `Impor ${state.ringkasan.valid} Baris Valid`}
              </button>
            ) : null}
          </div>
          {state.tahap === "pratinjau" && state.ringkasan && state.ringkasan.error > 0 ? (
            <p className="text-sm text-amber-800">
              {state.ringkasan.error} baris error akan dilewati. Perbaiki di
              berkas lalu pratinjau ulang, atau impor baris validnya saja.
            </p>
          ) : null}
        </form>
      </Card>

      {state.peringatan?.map((p) => (
        <p
          key={p}
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {p}
        </p>
      ))}

      {state.tahap === "pratinjau" && state.ringkasan ? (
        <Card>
          <h2 className="mb-3 font-semibold">Hasil Pratinjau</h2>
          <div className="mb-4 flex flex-wrap gap-2 text-sm">
            <StatusBadge>{state.ringkasan.total} baris</StatusBadge>
            <StatusBadge>{state.ringkasan.valid} valid</StatusBadge>
            <StatusBadge>{state.ringkasan.baru} data baru</StatusBadge>
            <StatusBadge>{state.ringkasan.perbarui} memperbarui data lama</StatusBadge>
            {state.ringkasan.error > 0 ? (
              <StatusBadge>{state.ringkasan.error} error</StatusBadge>
            ) : null}
          </div>
          <div className="tabel-gulir -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Baris</th>
                  <th className={thClass}>Data</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {barisTampil.map((b) => (
                  <tr key={b.nomor}>
                    <td className={tdClass}>{b.nomor}</td>
                    <td className={tdClass}>{b.ringkasan}</td>
                    <td className={tdClass}>
                      {b.valid ? (
                        <StatusBadge>
                          {b.aksi === "perbarui" ? "Perbarui" : "Baru"}
                        </StatusBadge>
                      ) : (
                        <StatusBadge>Gagal</StatusBadge>
                      )}
                    </td>
                    <td className={tdClass}>
                      {b.errors.length > 0 ? (
                        <ul className="list-disc space-y-0.5 pl-4 text-red-700">
                          {b.errors.map((e) => (
                            <li key={e}>{e}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-slate-500">Siap diimpor</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {barisTersembunyi > 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              Menampilkan {barisTampil.length} baris pertama (error lebih
              dulu); {barisTersembunyi} baris lain tidak ditampilkan tetapi
              tetap ikut diimpor bila valid.
            </p>
          ) : null}
        </Card>
      ) : null}

      {state.tahap === "selesai" && state.hasil ? (
        <Card>
          <h2 className="mb-3 font-semibold">Ringkasan Impor</h2>
          <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li>{state.hasil.dibuat} data baru dibuat</li>
            <li>{state.hasil.diperbarui} data lama diperbarui</li>
            {state.ringkasan && state.ringkasan.error > 0 ? (
              <li>{state.ringkasan.error} baris error dilewati (tidak diimpor)</li>
            ) : null}
            {state.hasil.gagal > 0 ? (
              <li>{state.hasil.gagal} baris valid gagal disimpan (lihat di bawah)</li>
            ) : null}
          </ul>
          {state.hasil.detailGagal.length > 0 ? (
            <div className="tabel-gulir -mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>Baris</th>
                    <th className={thClass}>Data</th>
                    <th className={thClass}>Alasan Gagal</th>
                  </tr>
                </thead>
                <tbody>
                  {state.hasil.detailGagal.map((g) => (
                    <tr key={g.nomor}>
                      <td className={tdClass}>{g.nomor}</td>
                      <td className={tdClass}>{g.ringkasan}</td>
                      <td className={`${tdClass} text-red-700`}>{g.pesan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <Link
            href={pathMaster}
            className="text-sm font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
          >
            Lihat data {labelJenis} →
          </Link>
        </Card>
      ) : null}
    </div>
  );
}
