import { prisma } from "@/lib/prisma";
import { getSession, validasiTenant } from "@/lib/auth";
import { BuatKodeSetup } from "@/components/buat-kode-setup";
import { setupAwalOperatorDemo } from "@/app/actions/setup-awal";
import { SetupPasswordPair } from "@/components/password-generator";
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
  const session = await getSession();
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
  let adminKepalaLogin = false;
  if (session?.isOperator && !session.aksesBantuanId) {
    bolehSetup = true;
  } else if (
    session &&
    operatorList.length === 0 &&
    session.madrasahId &&
    !session.aksesBantuanId
  ) {
    const hasil = await validasiTenant(session);
    adminKepalaLogin =
      hasil !== null &&
      (hasil.session.role === "ADMIN_MADRASAH" ||
        hasil.session.role === "KEPALA_MADRASAH");
    bolehSetup = adminKepalaLogin;
  }
  // Tanpa sesi, form tetap tampil selagi belum ada operator agar kode
  // setup sekali pakai dapat dimasukkan di domain aplikasi. Action
  // memvalidasi kode/sesi sebelum mengubah apa pun.
  const tampilForm = bolehSetup || operatorList.length === 0;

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
          {adminKepalaLogin && operatorList.length === 0 ? (
            <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
              <p className="mb-3 text-sm text-slate-700">
                Untuk menjalankan setup di domain aplikasi
                (app.sim-madrasah.my.id) tanpa sesi admin lama, buat kode
                setup sekali pakai di sini, lalu masukkan kode itu pada
                halaman yang sama di domain aplikasi.
              </p>
              <BuatKodeSetup />
            </div>
          ) : null}
          {tampilForm ? (
            <form action={setupAwalOperatorDemo} className="space-y-4">
              {!bolehSetup && operatorList.length === 0 ? (
                <Field label="Kode Setup Sekali Pakai">
                  <input
                    name="kodeSetup"
                    required
                    autoComplete="one-time-code"
                    placeholder="setup-…"
                    className={`${inputClass} font-mono`}
                  />
                </Field>
              ) : null}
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
                  <Field label="Email Operator">
                    <input
                      name="emailOperator"
                      type="email"
                      value={EMAIL_OPERATOR_AWAL}
                      readOnly
                      autoComplete="username"
                      className={inputClass}
                    />
                  </Field>
                  <SetupPasswordPair
                    label="Kata Sandi Operator (minimal 12 karakter)"
                    labelKonfirmasi="Konfirmasi Kata Sandi Operator"
                    name="passwordOperator"
                    konfirmasiName="konfirmasiOperator"
                    generatorLabel="Operator"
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
                  name="emailAdminDemo"
                  type="email"
                  value={EMAIL_ADMIN_DEMO}
                  readOnly
                  autoComplete="username"
                  className={inputClass}
                />
              </Field>
              {!adminDemoSudahSah ? (
                <>
                  <p className="text-sm text-slate-600">
                    Ketik kata sandi admin demo sendiri atau klik Buat Sandi
                    Kuat. Sandi operator dan admin demo boleh sama pada setup
                    awal; bila sama, operator sebaiknya mengganti sandinya
                    setelah login pertama lewat menu Akun Saya.
                  </p>
                  <SetupPasswordPair
                    label="Kata Sandi Admin Demo (minimal 12 karakter)"
                    labelKonfirmasi="Konfirmasi Kata Sandi Admin Demo"
                    name="passwordAdminDemo"
                    konfirmasiName="konfirmasiAdminDemo"
                    generatorLabel="Admin Demo"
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
              Operator platform sudah ada. Masuk sebagai operator untuk
              melengkapi tenant demo dari halaman ini.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
