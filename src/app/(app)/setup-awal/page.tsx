import { prisma } from "@/lib/prisma";
import { requireSession, validasiTenant } from "@/lib/auth";
import { setupAwalOperatorDemo } from "@/app/actions/setup-awal";
import { PasswordGenerator } from "@/components/password-generator";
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
 * - Operator sudah ada: hanya operator yang dapat melengkapi tenant demo.
 * Kata sandi operator dan admin demo diketik Zahra langsung di form ini;
 * setelah keduanya berhasil, akun lama hasan@aliyah.com dinonaktifkan.
 */
export default async function SetupAwalPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await requireSession();
  const { error, sukses } = await searchParams;

  const [operatorList, tenantDemo, adminDemo, adminLama] = await Promise.all([
    prisma.user.findMany({
      where: { isOperator: true, deletedAt: null },
      select: { nama: true, email: true, isAktif: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.madrasah.findUnique({
      where: { slug: DEMO_SLUG },
      select: {
        id: true,
        nama: true,
        statusLangganan: true,
        hapusDimintaAt: true,
        _count: { select: { siswa: true, guru: true, pendaftarPPDB: true } },
      },
    }),
    prisma.user.findUnique({
      where: { email: EMAIL_ADMIN_DEMO },
      select: {
        id: true,
        isAktif: true,
        memberships: {
          where: { role: "ADMIN_MADRASAH" },
          select: { madrasah: { select: { slug: true } } },
        },
      },
    }),
    prisma.user.findUnique({
      where: { email: "hasan@aliyah.com" },
      select: { isAktif: true },
    }),
  ]);
  const adminDemoSudahSah = Boolean(
    adminDemo?.memberships.some((m) => m.madrasah.slug === DEMO_SLUG),
  );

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

  return (
    <>
      <PageTitle
        title="Setup Awal & Tenant Demo"
        description="Membuat akun Operator Platform pertama dan tenant demo bersih untuk bahan demo penjualan. Operator tidak menjadi anggota tenant mana pun dan tidak dapat membuka data madrasah tanpa izin bantuan sementara."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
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
                Admin demo {adminDemoSudahSah ? "sudah siap" : "belum dibuat"}.
                Kata sandi portal demo acak dan tidak diketahui siapa pun;
                admin demo meresetnya sendiri lewat menu Pengguna di tenant
                demo sebelum demo ke calon pelanggan.
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Akun Admin Lama</dt>
              <dd className="font-medium">
                hasan@aliyah.com —{" "}
                {adminLama
                  ? adminLama.isAktif
                    ? "masih aktif; dinonaktifkan otomatis setelah operator dan admin demo berhasil dibuat."
                    : "sudah dinonaktifkan dan tidak dapat login."
                  : "tidak ditemukan."}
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
                    tenant. Ketik kata sandi sendiri atau klik Buat Sandi Kuat — sandi
                    hanya tampil di form ini untuk kamu simpan, tidak dikirim
                    lewat chat.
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
                      id="passwordOperator"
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
                      id="konfirmasiOperator"
                      name="konfirmasiOperator"
                      type="password"
                      required
                      minLength={12}
                      autoComplete="new-password"
                      className={inputClass}
                    />
                  </Field>
                  <PasswordGenerator
                    fieldId="passwordOperator"
                    konfirmasiId="konfirmasiOperator"
                    label="Operator"
                  />
                </>
              ) : (
                <p className="text-sm text-slate-600">
                  Menjalankan ulang setup melengkapi data demo yang belum ada
                  tanpa menggandakan dan tanpa menimpa kata sandi yang sudah
                  dibuat.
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
                  type="email"
                  value={EMAIL_ADMIN_DEMO}
                  readOnly
                  className={inputClass}
                />
              </Field>
              {!adminDemoSudahSah ? (
                <>
                  <p className="text-sm text-slate-600">
                    Ketik kata sandi admin demo sendiri atau klik Buat Sandi
                    Kuat. Gunakan kata
                    sandi yang berbeda dari kata sandi operator.
                  </p>
                  <Field label="Kata Sandi Admin Demo (minimal 12 karakter)">
                    <input
                      id="passwordAdminDemo"
                      name="passwordAdminDemo"
                      type="password"
                      required
                      minLength={12}
                      autoComplete="new-password"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Konfirmasi Kata Sandi Admin Demo">
                    <input
                      id="konfirmasiAdminDemo"
                      name="konfirmasiAdminDemo"
                      type="password"
                      required
                      minLength={12}
                      autoComplete="new-password"
                      className={inputClass}
                    />
                  </Field>
                  <PasswordGenerator
                    fieldId="passwordAdminDemo"
                    konfirmasiId="konfirmasiAdminDemo"
                    label="Admin Demo"
                  />
                </>
              ) : null}
              <button type="submit" className={buttonClass}>
                {operatorList.length === 0
                  ? "Buat Operator & Tenant Demo"
                  : "Siapkan Tenant Demo"}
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
