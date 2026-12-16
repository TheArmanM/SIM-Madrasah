import type { Berkas, KategoriBerkas } from "@prisma/client";
import { unggahBerkas, hapusBerkas } from "@/app/actions/berkas";
import {
  ACCEPT_BERKAS,
  ACCEPT_GAMBAR,
  KATEGORI_BERKAS_LABEL,
  KATEGORI_HANYA_GAMBAR,
  UKURAN_MAKS_BERKAS,
  formatUkuran,
} from "@/lib/berkas";
import { buttonClass, inputClass, labelClass } from "@/components/ui";

/** Form unggah satu berkas untuk kategori + relasi tertentu. */
export function FormUnggahBerkas({
  kategori,
  kembaliKe,
  pendaftarPPDBId,
  siswaId,
  guruId,
  suratId,
  labelTombol,
  denganKeterangan = true,
  denganJenisPPDB = false,
  formId,
}: {
  kategori: KategoriBerkas;
  kembaliKe: string;
  pendaftarPPDBId?: string;
  siswaId?: string;
  guruId?: string;
  suratId?: string;
  labelTombol?: string;
  denganKeterangan?: boolean;
  denganJenisPPDB?: boolean;
  /** Id form agar field di luar form dapat ikut terkirim (atribut form). */
  formId?: string;
}) {
  const hanyaGambar = KATEGORI_HANYA_GAMBAR.includes(kategori);
  return (
    <form id={formId} action={unggahBerkas} className="space-y-3">
      <input type="hidden" name="kategori" value={kategori} />
      <input type="hidden" name="kembaliKe" value={kembaliKe} />
      {pendaftarPPDBId ? (
        <input type="hidden" name="pendaftarPPDBId" value={pendaftarPPDBId} />
      ) : null}
      {siswaId ? <input type="hidden" name="siswaId" value={siswaId} /> : null}
      {guruId ? <input type="hidden" name="guruId" value={guruId} /> : null}
      {suratId ? <input type="hidden" name="suratId" value={suratId} /> : null}
      {denganJenisPPDB ? (
        <label className="block">
          <span className={labelClass}>Jenis Berkas PPDB</span>
          <select name="tandaiBerkasPPDB" className={inputClass} defaultValue="">
            <option value="">— Lainnya —</option>
            <option value="KK">Kartu Keluarga (KK)</option>
            <option value="AKTA">Akta Kelahiran</option>
            <option value="IJAZAH">Ijazah / SKL</option>
            <option value="FOTO">Pas Foto</option>
          </select>
        </label>
      ) : null}
      <label className="block">
        <span className={labelClass}>
          {KATEGORI_BERKAS_LABEL[kategori]} (
          {hanyaGambar ? "JPEG/PNG/WebP" : "JPEG/PNG/WebP/PDF"}, maks{" "}
          {formatUkuran(UKURAN_MAKS_BERKAS)})
        </span>
        <input
          name="berkas"
          type="file"
          required
          accept={hanyaGambar ? ACCEPT_GAMBAR : ACCEPT_BERKAS}
          className="block w-full min-h-11 rounded-xl border border-slate-300/90 bg-white px-3 py-2 text-base sm:text-sm text-slate-800 file:mr-3 file:min-h-9 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white"
        />
      </label>
      {denganKeterangan ? (
        <label className="block">
          <span className={labelClass}>Keterangan (opsional)</span>
          <input
            name="keterangan"
            className={inputClass}
            placeholder="mis. KK halaman 1, foto terbaru"
          />
        </label>
      ) : null}
      <button type="submit" className={buttonClass}>
        {labelTombol ?? "Unggah Berkas"}
      </button>
    </form>
  );
}

export function ThumbnailBerkas({
  berkas,
  className = "h-14 w-14",
}: {
  berkas: Pick<Berkas, "id" | "mimeType" | "namaAman">;
  className?: string;
}) {
  if (berkas.mimeType.startsWith("image/")) {
    return (
      // Rute berkas terotorisasi; next/image tidak dipakai agar cek
      // sesi/tenant tidak terlewati optimizer.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/berkas/${berkas.id}`}
        alt={berkas.namaAman}
        loading="lazy"
        className={`${className} shrink-0 rounded-xl border border-emerald-900/10 bg-emerald-50 object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} flex shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-xs font-bold text-red-700`}
    >
      PDF
    </span>
  );
}

/** Daftar berkas ringkas dengan tautan lihat/unduh dan hapus. */
export function DaftarBerkas({
  daftar,
  kembaliKe,
  bolehHapus,
  kosong = "Belum ada berkas.",
}: {
  daftar: Berkas[];
  kembaliKe: string;
  bolehHapus: boolean;
  kosong?: string;
}) {
  if (daftar.length === 0) {
    return <p className="text-sm text-slate-500">{kosong}</p>;
  }
  return (
    <ul className="space-y-2.5">
      {daftar.map((b) => (
        <li
          key={b.id}
          className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-emerald-900/[0.07] bg-white p-3 shadow-sm"
        >
          <ThumbnailBerkas berkas={b} />
          <div className="min-w-0 flex-1 basis-40">
            <p className="truncate text-sm font-semibold text-slate-800">
              {b.namaAsli}
            </p>
            <p className="text-xs text-slate-500">
              {KATEGORI_BERKAS_LABEL[b.kategori]} · {formatUkuran(b.ukuranBytes)}{" "}
              · {b.visibilitas === "PUBLIK" ? "Publik (landing)" : "Privat"}
              {b.keterangan ? ` · ${b.keterangan}` : ""}
            </p>
            <p className="text-xs text-slate-400">
              {b.createdAt.toLocaleDateString("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/berkas/${b.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-100 sm:min-h-0 sm:text-xs"
            >
              Lihat
            </a>
            <a
              href={`/api/berkas/${b.id}?unduh=1`}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:min-h-0 sm:text-xs"
            >
              Unduh
            </a>
            {bolehHapus ? (
              <details>
                <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-lg border border-red-200 bg-red-50/60 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 sm:min-h-0 sm:text-xs [&::-webkit-details-marker]:hidden">
                  Hapus
                </summary>
                <form
                  action={hapusBerkas}
                  className="animate-naik mt-2 w-[min(16rem,calc(100vw-6rem))] space-y-2.5 rounded-2xl border border-red-100 bg-red-50/80 p-3.5 shadow-lg"
                >
                  <input type="hidden" name="berkasId" value={b.id} />
                  <input type="hidden" name="kembaliKe" value={kembaliKe} />
                  <label className="flex items-start gap-2.5 text-sm leading-relaxed text-red-800 sm:text-xs">
                    <input
                      name="konfirmasi"
                      type="checkbox"
                      required
                      className="mt-0.5 accent-red-700"
                    />
                    Saya yakin menghapus berkas ini. Isi berkas hilang
                    permanen dan kuota penyimpanan kembali.
                  </label>
                  <button
                    type="submit"
                    className="min-h-11 w-full rounded-lg bg-gradient-to-br from-red-600 to-red-800 px-3 py-2 text-sm font-semibold text-white shadow transition hover:brightness-110 sm:min-h-0 sm:text-xs"
                  >
                    Ya, Hapus
                  </button>
                </form>
              </details>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
