import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireSession, validasiTenant } from "@/lib/auth";
import { setupAwalOperatorDemo } from "@/app/actions/setup-awal";
import {
  DEMO_SLUG,
  EMAIL_ADMIN_DEMO,
  EMAIL_OPERATOR_AWAL,
  EMAIL_SISWA_DEMO,
  EMAIL_WALI_DEMO,
} from "@/lib/demo-tenant";
import {
  buttonClass,
  Card,
  ErrorBanner,
  Field,
  inputClass,
  PageTitle,
  StatusBadge,
  SuccessBanner,
} from "@/components/ui";

/**
 * Setup awal platform + tenant demo bersih.
 * - Belum ada operator: Admin/Kepala tenant yang login membuat operator
 *   pertama (kata sandi diketik sendiri di form ini) + tenant demo.
 * - Operator sudah ada: hanya operator yang dapat melengkapi tenant demo
 *   dan menerbitkan ulang undangan admin demo.
 */
export default async function SetupAwalPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireSession();
  const { error, sukses } = await searchParams;

  const [operatorList, tenantDemo] = await Promise.all([
    prisma.user.findMany({
      where: { isOperator: true, deletedAt: null },
      select: { nama: true, email: true, isAktif: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.madrasah.findUnique({
      where: { slug: DEMO_SLUG },
      select: {
        nama: true,
        statusLangganan: true,
        hapusDimintaAt: true,
        _count: { select: { siswa: true, guru: true, pendaftarPPDB: true } },
      },
    }),
  ]);

  let bolehSetup = false;
  if (session.isOperator && !session.aksesBantuanId) {
    bolehSetup = true;
  } else if (
    operatorList.length === 0 &&
    session.madrasahId &&
    !session.aksesBantuanId
  ) {
    const hasil = await validasiTenant(session);
    bolehSetup =
      hasil !== null &&
      (hasil.session.role === "ADMIN_MADRASAH" ||
        hasil.session.role === "KEPALA_MADRASAH");
  }

  const cookieStore = await cookies();
  let undanganFlash: { email: string; tautan: string } | null = null;
  try {
    const mentah = cookieStore.get("sim_undangan_admin_demo")?.value;
    if (mentah) undanganFlash = JSON.parse(mentah);
  } catch {
    undanganFlash = null;
  }

  return (
    <>
      <PageTitle
        title="Setup Awal & Tenant Demo"
        description="Membuat akun Operator Platform pertama dan tenant demo bersih untuk bahan demo penjualan. Operator tidak menjadi anggota tenant mana pun dan tidak dapat membuka data madrasah tanpa izin bantuan sementara."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      {undanganFlash ? (
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p className="font-semibold">
            Tautan undangan admin demo untuk {undanganFlash.email} (tampil
            sekali, berlaku 7 hari, sekali pakai):
          </p>
          <code className="mt-1 block break-all rounded bg-white px-2 py-1 font-mono text-xs">
            {undanganFlash.tautan}
          </code>
          <p className="mt-1 text-xs">
            Buka tautan itu (tambahkan alamat situs di depannya) untuk
            mengatur kata sandi admin demo sendiri. Jangan kirim tautan ini
            ke orang lain.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">Status Saat Ini</h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-slate-500">Akun Operator Platform</dt>
              <dd className="font-medium">
                {operatorList.length === 0
                  ? "Belum ada — konsol /operator belum dapat dimasuki siapa pun."
                  : operatorList
                      .map((op) => `${op.nama} (${op.email})`)
                      .join(", ")}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Tenant Demo</dt>
              <dd className="font-medium">
                {tenantDemo ? (
                  <>
                    {tenantDemo.nama} ({DEMO_SLUG}) · {tenantDemo._count.siswa}{" "}
                    siswa · {tenantDemo._count.guru} guru ·{" "}
                    {tenantDemo._count.pendaftarPPDB} pendaftar PPDB{" "}
                    <StatusBadge>{tenantDemo.statusLangganan}</StatusBadge>
                  </>
                ) : (
                  "Belum ada."
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Akun Demo</dt>
              <dd className="font-medium">
                Admin {EMAIL_ADMIN_DEMO} · Portal siswa {EMAIL_SISWA_DEMO} ·
                Portal wali {EMAIL_WALI_DEMO}
              </dd>
              <dd className="mt-1 text-slate-600">
                Kata sandi portal demo acak dan tidak diketahui siapa pun;
                admin demo meresetnya sendiri lewat menu Pengguna di tenant
                demo sebelum demo ke calon pelanggan.
              </dd>
            </div>
          </dl>
        </Card>

        <Card>
          <h2 className="mb-2 font-semibold text-emerald-950">
            {operatorList.length === 0
              ? "Buat Operator & Tenant Demo"
              : "Lengkapi Tenant Demo"}
          </h2>
          {bolehSetup ? (
            <form action={setupAwalOperatorDemo} className="space-y-4">
              {operatorList.length === 0 ? (
                <>
                  <p className="text-sm text-slate-600">
                    Akun operator dibuat dengan email resmi{" "}
                    <strong>{EMAIL_OPERATOR_AWAL}</strong>, tanpa membership
                    tenant. Ketik kata sandinya sendiri di sini — kata sandi
                    tidak dikirim lewat chat dan tidak ditampilkan lagi.
                  </p>
                  <Field label="Nama Operator">
                    <input
                      name="namaOperator"
                      required
                      defaultValue="Operator Platform"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Kata Sandi Operator (minimal 12 karakter)">
                    <input
                      name="passwordOperator"
                      type="password"
                      required
                      minLength={12}
                      autoComplete="new-password"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Konfirmasi Kata Sandi Operator">
                    <input
                      name="konfirmasiOperator"
                      type="password"
                      required
                      minLength={12}
                      autoComplete="new-password"
                      className={inputClass}
                    />
                  </Field>
                </>
              ) : (
                <p className="text-sm text-slate-600">
                  Menjalankan ulang setup melengkapi data demo yang belum ada
                  (tanpa menggandakan) dan menerbitkan undangan admin demo
                  baru; undangan lama yang belum dipakai dibatalkan.
                </p>
              )}
              <Field label="Nama Admin Demo">
                <input
                  name="namaAdminDemo"
                  required
                  defaultValue="Admin Madrasah Demo"
                  className={inputClass}
                />
              </Field>
              <Field label="Email Admin Demo">
                <input
                  name="emailAdminDemo"
                  type="email"
                  required
                  defaultValue={EMAIL_ADMIN_DEMO}
                  className={inputClass}
                />
              </Field>
              <button type="submit" className={buttonClass}>
                {operatorList.length === 0
                  ? "Buat Operator & Tenant Demo"
                  : "Siapkan Tenant Demo & Undangan Admin"}
              </button>
            </form>
          ) : (
            <p className="text-sm text-slate-600">
              {operatorList.length === 0
                ? "Setup awal hanya dapat dijalankan Admin/Kepala Madrasah yang sudah login. Masuk dengan akun admin madrasah Anda, lalu buka halaman ini lagi."
                : "Operator platform sudah ada. Masuk sebagai operator untuk melengkapi tenant demo dari halaman ini."}
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
