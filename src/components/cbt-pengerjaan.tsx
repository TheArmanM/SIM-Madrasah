"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { simpanJawaban } from "@/app/actions/cbt-lms";
import { formatSisaWaktu, nomorSoalKosong } from "@/lib/cbt-lms";
import { buttonClass, inputClass } from "@/components/ui";

export interface SoalCbtTampil {
  bankSoalId: string;
  pertanyaan: string;
  jenis: "PILIHAN_GANDA" | "ESAI";
  opsi: string[];
  poin: number;
  jawabanAwal: string;
}

type StatusSimpan = "tersimpan" | "menyimpan" | "gagal" | "belum";

/**
 * Pengerjaan CBT siswa: satu soal per tampilan, navigasi nomor dengan
 * status terjawab, autosave ke /api/cbt/autosave (PG langsung, esai
 * debounce), timer batas waktu, peringatan soal kosong + konfirmasi
 * sebelum kumpul. Submit akhir tetap lewat server action simpanJawaban
 * (nilai PG otomatis, esai dinilai guru).
 */
export function CbtPengerjaan({
  ujianId,
  soal,
  batasWaktuIso,
}: {
  ujianId: string;
  soal: SoalCbtTampil[];
  batasWaktuIso: string;
}) {
  const [indeks, setIndeks] = useState(0);
  const [jawaban, setJawaban] = useState<Record<string, string>>(() =>
    Object.fromEntries(soal.map((s) => [s.bankSoalId, s.jawabanAwal])),
  );
  const [status, setStatus] = useState<Record<string, StatusSimpan>>(() =>
    Object.fromEntries(
      soal.map((s) => [s.bankSoalId, s.jawabanAwal.trim() ? "tersimpan" : "belum"]),
    ),
  );
  const [pesanGagal, setPesanGagal] = useState<string | null>(null);
  const [terakhirTersimpan, setTerakhirTersimpan] = useState<string | null>(null);
  const [sisaMs, setSisaMs] = useState(() =>
    Math.max(0, new Date(batasWaktuIso).getTime() - Date.now()),
  );
  const [mengirim, setMengirim] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const siapSubmitRef = useRef(false);
  const timerEsaiRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const jawabanRef = useRef(jawaban);
  const statusRef = useRef(status);
  useEffect(() => {
    jawabanRef.current = jawaban;
  }, [jawaban]);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const soalIds = useMemo(() => soal.map((s) => s.bankSoalId), [soal]);
  const kosong = nomorSoalKosong(soalIds, jawaban);
  const terjawab = soal.length - kosong.length;
  const aktif = soal[indeks];
  const adaGagal = Object.values(status).includes("gagal");
  const adaMenyimpan = Object.values(status).includes("menyimpan");

  const autosave = useCallback(
    async (bankSoalId: string, nilai: string): Promise<boolean> => {
      setStatus((prev) => ({ ...prev, [bankSoalId]: "menyimpan" }));
      try {
        const res = await fetch("/api/cbt/autosave", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ujianId, bankSoalId, jawaban: nilai }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          pesan?: string;
          tersimpanAt?: string;
        } | null;
        if (!res.ok || !data?.ok) {
          throw new Error(data?.pesan ?? "Autosave gagal. Periksa koneksi lalu coba lagi.");
        }
        setStatus((prev) => ({ ...prev, [bankSoalId]: "tersimpan" }));
        setPesanGagal(null);
        setTerakhirTersimpan(
          new Date(data.tersimpanAt ?? Date.now()).toLocaleTimeString("id-ID"),
        );
        return true;
      } catch (e) {
        setStatus((prev) => ({ ...prev, [bankSoalId]: "gagal" }));
        setPesanGagal(
          e instanceof Error ? e.message : "Autosave gagal. Periksa koneksi lalu coba lagi.",
        );
        return false;
      }
    },
    [ujianId],
  );

  const simpanTertunda = useCallback(async (): Promise<boolean> => {
    for (const t of timerEsaiRef.current.values()) clearTimeout(t);
    timerEsaiRef.current.clear();
    const tertunda = soalIds.filter((id) =>
      ["gagal", "menyimpan"].includes(statusRef.current[id] ?? "belum"),
    );
    let semuaOk = true;
    for (const id of tertunda) {
      const ok = await autosave(id, jawabanRef.current[id] ?? "");
      semuaOk = semuaOk && ok;
    }
    return semuaOk;
  }, [autosave, soalIds]);

  function ubahJawaban(bankSoalId: string, nilai: string, jenis: SoalCbtTampil["jenis"]) {
    setJawaban((prev) => ({ ...prev, [bankSoalId]: nilai }));
    if (jenis === "PILIHAN_GANDA") {
      void autosave(bankSoalId, nilai);
      return;
    }
    // Esai: debounce agar tidak mengirim setiap ketikan.
    setStatus((prev) => ({ ...prev, [bankSoalId]: "menyimpan" }));
    const lama = timerEsaiRef.current.get(bankSoalId);
    if (lama) clearTimeout(lama);
    timerEsaiRef.current.set(
      bankSoalId,
      setTimeout(() => {
        void autosave(bankSoalId, nilai);
      }, 800),
    );
  }

  // Timer batas waktu; habis -> kumpulkan otomatis (server finalisasi
  // dari jawaban ter-autosave, jawaban baru tidak diterima).
  useEffect(() => {
    const batas = new Date(batasWaktuIso).getTime();
    const tick = () => setSisaMs(Math.max(0, batas - Date.now()));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [batasWaktuIso]);

  useEffect(() => {
    if (sisaMs > 0 || siapSubmitRef.current) return;
    siapSubmitRef.current = true;
    formRef.current?.requestSubmit();
  }, [sisaMs]);

  useEffect(() => {
    const timers = timerEsaiRef.current;
    return () => {
      for (const t of timers.values()) clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    if (!adaGagal && !adaMenyimpan) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [adaGagal, adaMenyimpan]);

  async function tanganiSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (siapSubmitRef.current) return; // submit programatik setelah konfirmasi/flush
    e.preventDefault();
    if (mengirim) return;
    const ringkasan =
      kosong.length > 0
        ? `Masih ada ${kosong.length} soal kosong (nomor ${kosong.join(", ")}). ` +
          `Terjawab ${terjawab} dari ${soal.length} soal. Tetap kumpulkan ujian? ` +
          "Setelah dikumpulkan jawaban tidak bisa diubah."
        : `Semua ${soal.length} soal sudah terjawab. Kumpulkan ujian sekarang? ` +
          "Setelah dikumpulkan jawaban tidak bisa diubah.";
    if (!window.confirm(ringkasan)) return;
    setMengirim(true);
    // Flush autosave tertunda dulu; form submit juga membawa semua jawaban
    // sebagai cadangan selama belum lewat batas waktu.
    await simpanTertunda();
    siapSubmitRef.current = true;
    formRef.current?.requestSubmit();
  }

  if (!aktif) return <p className="text-sm text-slate-600">Ujian ini belum punya soal.</p>;

  const statusAktif = status[aktif.bankSoalId] ?? "belum";
  const indikator =
    statusAktif === "menyimpan" || adaMenyimpan
      ? "Menyimpan…"
      : adaGagal
        ? "Gagal menyimpan"
        : terakhirTersimpan
          ? `Tersimpan ${terakhirTersimpan}`
          : terjawab > 0
            ? "Tersimpan di server"
            : "Belum ada jawaban tersimpan";

  return (
    <form ref={formRef} action={simpanJawaban} onSubmit={tanganiSubmit}>
      <input type="hidden" name="ujianId" value={ujianId} />
      <input type="hidden" name="aksi" value="submit" />
      {soal.map((s) => (
        <input
          key={s.bankSoalId}
          type="hidden"
          name={`jawaban_${s.bankSoalId}`}
          value={jawaban[s.bankSoalId] ?? ""}
        />
      ))}

      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <span
          className={`rounded-full px-3 py-1 font-bold tabular-nums ${
            sisaMs <= 5 * 60 * 1000
              ? "bg-red-100 text-red-800"
              : "bg-emerald-50 text-emerald-900"
          }`}
          aria-live="polite"
        >
          Sisa waktu {formatSisaWaktu(sisaMs)}
        </span>
        <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
          Terjawab <strong>{terjawab}</strong> dari {soal.length} soal
        </span>
        <span
          className={`rounded-full px-3 py-1 font-semibold ${
            adaGagal
              ? "bg-red-50 text-red-800"
              : adaMenyimpan
                ? "bg-amber-50 text-amber-900"
                : "bg-emerald-50 text-emerald-900"
          }`}
          aria-live="polite"
        >
          {indikator}
        </span>
        {adaGagal ? (
          <button
            type="button"
            className="font-semibold text-red-800 underline"
            onClick={() => void simpanTertunda()}
          >
            Coba simpan lagi
          </button>
        ) : null}
      </div>
      {pesanGagal ? (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {pesanGagal} Jawabanmu tetap tampil di halaman ini; jangan tutup halaman
          sebelum status berubah menjadi Tersimpan atau ujian dikumpulkan.
        </p>
      ) : null}
      <div
        className="mb-5 h-2 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuenow={terjawab}
        aria-valuemin={0}
        aria-valuemax={soal.length}
        aria-label="Kemajuan menjawab"
      >
        <div
          className="h-full rounded-full bg-emerald-600 transition-all"
          style={{ width: `${soal.length ? (terjawab / soal.length) * 100 : 0}%` }}
        />
      </div>

      <fieldset className="rounded-2xl border border-slate-200 p-4 sm:p-5">
        <legend className="px-1 font-bold">
          Soal {indeks + 1} dari {soal.length} ({aktif.poin} poin)
          {(jawaban[aktif.bankSoalId] ?? "").trim() ? " · Terjawab" : " · Belum dijawab"}
        </legend>
        <p className="mb-4 whitespace-pre-wrap leading-7">{aktif.pertanyaan}</p>
        {aktif.jenis === "PILIHAN_GANDA" ? (
          <div className="space-y-2">
            {aktif.opsi.map((o, i) => (
              <label
                key={`${aktif.bankSoalId}-${i}`}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition ${
                  jawaban[aktif.bankSoalId] === o
                    ? "border-emerald-600 bg-emerald-50 font-semibold"
                    : "border-slate-200 hover:border-emerald-300"
                }`}
              >
                <input
                  type="radio"
                  name={`tampil_${aktif.bankSoalId}`}
                  value={o}
                  checked={jawaban[aktif.bankSoalId] === o}
                  onChange={() => ubahJawaban(aktif.bankSoalId, o, aktif.jenis)}
                  className="mt-1 accent-emerald-700"
                />
                <span>{o}</span>
              </label>
            ))}
          </div>
        ) : (
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">
              Jawaban esai (tersimpan otomatis saat mengetik)
            </span>
            <textarea
              value={jawaban[aktif.bankSoalId] ?? ""}
              onChange={(e) => ubahJawaban(aktif.bankSoalId, e.target.value, aktif.jenis)}
              className={inputClass}
              rows={6}
              placeholder="Tulis jawabanmu di sini…"
            />
          </label>
        )}
      </fieldset>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={indeks === 0}
          onClick={() => setIndeks((i) => Math.max(0, i - 1))}
          className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          ← Soal sebelumnya
        </button>
        {indeks < soal.length - 1 ? (
          <button
            type="button"
            onClick={() => setIndeks((i) => Math.min(soal.length - 1, i + 1))}
            className="min-h-11 rounded-xl border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-900"
          >
            Soal berikutnya →
          </button>
        ) : (
          <span className="text-sm text-slate-500">Soal terakhir. Periksa nomor soal sebelum mengumpulkan.</span>
        )}
      </div>

      <nav aria-label="Navigasi nomor soal" className="mt-5">
        <p className="mb-2 text-sm font-semibold text-slate-700">
          Nomor soal{" "}
          <span className="font-normal text-slate-500">
            (hijau = terjawab, putih = kosong)
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          {soal.map((s, i) => {
            const sudah = (jawaban[s.bankSoalId] ?? "").trim() !== "";
            return (
              <button
                key={s.bankSoalId}
                type="button"
                onClick={() => setIndeks(i)}
                aria-current={i === indeks ? "true" : undefined}
                aria-label={`Soal ${i + 1}${sudah ? ", terjawab" : ", kosong"}`}
                className={`h-11 w-11 rounded-xl border text-sm font-bold tabular-nums transition ${
                  sudah
                    ? "border-emerald-700 bg-emerald-600 text-white"
                    : "border-slate-300 bg-white text-slate-700"
                } ${i === indeks ? "ring-4 ring-emerald-600/25" : ""}`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </nav>

      {kosong.length > 0 ? (
        <p className="mt-4 text-sm text-amber-900">
          Soal kosong: nomor {kosong.join(", ")}. Kamu tetap bisa mengumpulkan,
          tetapi akan diminta konfirmasi terlebih dahulu.
        </p>
      ) : (
        <p className="mt-4 text-sm text-emerald-900">Semua soal sudah terjawab.</p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          className="min-h-11 rounded-xl border border-emerald-700 px-4 py-2.5 text-sm font-semibold text-emerald-900"
          onClick={() =>
            void autosave(aktif.bankSoalId, jawabanRef.current[aktif.bankSoalId] ?? "")
          }
        >
          Simpan soal ini sekarang
        </button>
        <button type="submit" disabled={mengirim} className={buttonClass}>
          {mengirim ? "Mengumpulkan…" : "Kumpulkan Ujian"}
        </button>
      </div>
      <p className="mt-3 text-sm text-slate-600">
        Jawaban tersimpan otomatis di server setiap memilih opsi atau berhenti
        mengetik esai, jadi aman bila halaman dimuat ulang. Token hanya diminta
        saat mulai ujian, tidak perlu dimasukkan lagi saat menyimpan jawaban.
      </p>
    </form>
  );
}
