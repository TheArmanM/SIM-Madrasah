import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession, validasiTenant } from "@/lib/auth";
import { BuatKodeSetup } from "@/components/buat-kode-setup";
import { setupAwalOperatorDemo } from "@/app/actions/setup-awal";
import { SetupPasswordPair } from "@/components/password-generator";
import { EMAIL_OPERATOR_AWAL, TENANT_DEMO } from "@/lib/demo-tenant";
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
 * Setup awal platform + empat tenant demo (MI, MTs, MA, SMP). Halaman ini
 * khusus Operator Platform:
 * - Operator sudah ada: hanya sesi operator platform yang boleh membuka
 *   halaman ini. Tenant Admin/Kepala (dan role tenant lain) ditolak di
 *   server, bukan hanya disembunyikan dari menu.
 * - Belum ada operator (bootstrap): Admin/Kepala tenant yang login, atau
 *   pemegang kode setup sekali pakai yang dibuat Admin/Kepala itu, dapat
 *   membuat operator pertama (kata sandi diketik sendiri di form ini) +
 *   tenant demo. Begitu operator terbentuk, jalur bootstrap tertutup.
 * Kata sandi diketik Zahra langsung di form ini; setelah setup awal
 * berhasil, akun lama hasan@aliyah.com dinonaktifkan.
 */
export default async function SetupAwalPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sukses?: string }>;
}) {
  const session = await getSession();
  const { error, sukses } = await searchParams;

  const [operatorList, adminLama, statusDemo] = await Promise.all([
    prisma.user.findMany({
      where: { isOperator: true, deletedAt: null },
      select: { nama: true, email: true, isAktif: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.user.findUnique({
      where: { email: "hasan@aliyah.com" },
      select: { isAktif: true },
    }),
    Promise.all(
      TENANT_DEMO.map(async (konfigurasi) => {
        const [tenant, admin] = await Promise.all([
          prisma.madrasah.findUnique({
            where: { slug: konfigurasi.slug },
            select: {
              nama: true,
              statusLangganan: true,
              _count: {
                select: { siswa: true, guru: true, pendaftarPPDB: true, rombel: true },
              },
            },
          }),
          prisma.user.findUnique({
            where: { email: konfigurasi.emailAdmin },
            select: {
              memberships: {
                where: { role: "ADMIN_MADRASAH" },
                select: { madrasah: { select: { slug: true } } },
              },
            },
          }),
        ]);
        const akunRole = konfigurasi.akunRole ? [
          ...konfigurasi.akunRole.map((a) => ({ email: a.email, role: a.role, label: a.label })),
          { email: konfigurasi.emailSiswa, role: "SISWA" as const, label: "Siswa" },
          { email: konfigurasi.emailWali, role: "WALI_MURID" as const, label: "Wali" },
        ] : [];
        const statusRole = await Promise.all(akunRole.map(async (akun) => {
          const pengguna = await prisma.user.findUnique({ where: { email: akun.email }, select: { memberships: { where: { role: akun.role }, select: { madrasah: { select: { slug: true } } } } } });
          return { ...akun, sudahSah: Boolean(pengguna?.memberships.some((m) => m.madrasah.slug === konfigurasi.slug)) };
        }));
        return {
          konfigurasi,
          tenant,
          statusRole,
          roleSudahSah: statusRole.length === 0 || statusRole.every((r) => r.sudahSah),
          adminSudahSah: Boolean(
            admin?.memberships.some((m) => m.madrasah.slug === konfigurasi.slug),
          ),
        };
      }),
    ),
  ]);

  // Guard server: operator platform harus benar-benar ada di database
  // (bukan sekadar klaim sesi) dan bukan sesi izin bantuan tenant.
  const operatorLogin =
    session?.isOperator && !session.aksesBantuanId
      ? await prisma.user.findFirst({
          where: {
            id: session.userId,
            isOperator: true,
            isAktif: true,
            deletedAt: null,
          },
          select: { id: true },
        })
      : null;

  let bolehSetup = false;
  let adminKepalaLogin = false;
  if (operatorLogin) {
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
  if (!bolehSetup && operatorList.length > 0) {
    // Operator sudah ada: tenant Admin/Kepala dan role lain tidak dapat
    // membuka halaman/status setup sama sekali.
    redirect(
      session?.madrasahId
        ? "/dashboard?error=akses-ditolak"
        : "/login?error=" +
            encodeURIComponent(
              "Setup Awal & Demo khusus Operator Platform. Masuk sebagai operator untuk membukanya.",
            ),
    );
  }
  if (!bolehSetup && session && operatorList.length === 0) {
    // Bootstrap hanya untuk Admin/Kepala tenant yang login; sesi role
    // lain ditolak. Tanpa sesi, form kode sekali pakai tetap tampil agar
    // kode dapat dimasukkan di domain aplikasi.
    redirect("/dashboard?error=akses-ditolak");
  }
  const tampilForm = bolehSetup || operatorList.length === 0;

  return (
    <>
      <PageTitle
        title="Setup Awal & Tenant Demo"
        description="Khusus Operator Platform: membuat akun operator pertama dan empat tenant demo (MI, MTs, MA, SMP) untuk bahan demo penjualan. Operator tidak menjadi anggota tenant mana pun dan tidak dapat membuka data sekolah/madrasah tanpa izin bantuan sementara."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={sukses} />
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold text-emerald-950">Status Saat Ini</h2>
          <dl className="space-y-3 text-sm select-text">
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
            {statusDemo.map(({ konfigurasi, tenant, adminSudahSah, statusRole }) => (
              <div key={konfigurasi.slug}>
                <dt className="text-slate-500">
                  Tenant Demo {konfigurasi.kodeJenjang}
                </dt>
                <dd className="font-medium">
                  {tenant ? (
                    <>
                      {tenant.nama} ({konfigurasi.slug}) · {tenant._count.rombel}{" "}
                      rombel · {tenant._count.siswa} siswa · {tenant._count.guru}{" "}
                      guru · {tenant._count.pendaftarPPDB} pendaftar PPDB{" "}
                      <StatusBadge>{tenant.statusLangganan}</StatusBadge>
                    </>
                  ) : (
                    "Belum ada."
                  )}
                </dd>
                <dd className="mt-1 break-words text-slate-600 select-text [overflow-wrap:anywhere]">
                  Admin {konfigurasi.emailAdmin}{" "}
                  {adminSudahSah ? "sudah siap" : "belum dibuat"}.
                  {statusRole.length > 0 ? <> Login role inti: {statusRole.map((r) => `${r.label} ${r.email} ${r.sudahSah ? "siap" : "belum dibuat"}`).join(" · ")}.</> : <> Portal siswa {konfigurasi.emailSiswa} · Portal wali {konfigurasi.emailWali}. Kata sandi portal demo acak; admin demo meresetnya lewat menu Pengguna sebelum demo.</>}
                </dd>
              </div>
            ))}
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
              ? "Buat Operator & 4 Tenant Demo"
              : "Siapkan Tenant Demo (MI, MTs, MA, SMP)"}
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
                  Satu submit membuat/melengkapi keempat tenant demo (MI kelas 1-6, MTs/SMP kelas 7-9, MA kelas 10-12) tanpa
                  menggandakan data dan tanpa menimpa kata sandi yang sudah
                  dibuat. Isi sandi hanya untuk admin demo yang belum ada.
                </p>
              )}
              {statusDemo.map(({ konfigurasi, adminSudahSah, roleSudahSah }) =>
                adminSudahSah && roleSudahSah ? (
                  <div
                    key={konfigurasi.slug}
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-900 select-text [overflow-wrap:anywhere]"
                  >
                    <strong>{konfigurasi.nama}</strong> sudah siap — admin{" "}
                    {konfigurasi.emailAdmin}. Sandinya tidak diubah.
                  </div>
                ) : (
                  <fieldset
                    key={konfigurasi.slug}
                    className="space-y-4 rounded-xl border border-slate-200 px-3 py-3"
                  >
                    <legend className="px-1 text-sm font-semibold text-emerald-950">
                      {konfigurasi.nama} (kelas {konfigurasi.tingkatAwal}-
                      {konfigurasi.tingkatAwal + konfigurasi.jumlahTingkat - 1})
                    </legend>
                    {adminSudahSah ? <p className="text-sm text-slate-600">Admin {konfigurasi.emailAdmin} sudah siap; sandinya tidak diubah.</p> : <>
                    <Field label={`Nama Admin Demo ${konfigurasi.kodeJenjang}`}>
                      <input
                        name={`namaAdminDemo${konfigurasi.akhiranField}`}
                        required
                        defaultValue={konfigurasi.namaAdmin}
                        className={inputClass}
                      />
                    </Field>
                    <Field label={`Email Admin Demo ${konfigurasi.kodeJenjang}`}>
                      <input
                        name={`emailAdminDemo${konfigurasi.akhiranField}`}
                        type="email"
                        value={konfigurasi.emailAdmin}
                        readOnly
                        autoComplete="username"
                        className={inputClass}
                      />
                    </Field>
                    <p className="text-sm text-slate-600">
                      Ketik kata sandi admin demo {konfigurasi.kodeJenjang}{" "}
                      sendiri atau klik Buat Sandi Kuat, lalu salin/simpan
                      sebelum submit.
                    </p>
                    <SetupPasswordPair
                      label={`Kata Sandi Admin Demo ${konfigurasi.kodeJenjang} (minimal 12 karakter)`}
                      labelKonfirmasi={`Konfirmasi Kata Sandi Admin Demo ${konfigurasi.kodeJenjang}`}
                      name={`passwordAdminDemo${konfigurasi.akhiranField}`}
                      konfirmasiName={`konfirmasiAdminDemo${konfigurasi.akhiranField}`}
                      generatorLabel={`Admin Demo ${konfigurasi.kodeJenjang}`}
                    />
                    </>}
                    {!roleSudahSah ? <>
                      <p className="text-sm text-slate-600">Satu kata sandi bersama untuk login role inti yang belum dibuat: Kepala Sekolah, Guru, Siswa, dan Wali. Akun yang sudah ada tidak ditimpa sandinya.</p>
                      <SetupPasswordPair
                        label="Kata Sandi Role Demo Sekolah (minimal 12 karakter)"
                        labelKonfirmasi="Konfirmasi Kata Sandi Role Demo Sekolah"
                        name={`passwordRoleDemo${konfigurasi.akhiranField}`}
                        konfirmasiName={`konfirmasiRoleDemo${konfigurasi.akhiranField}`}
                        generatorLabel="Role Demo Sekolah"
                      />
                    </> : null}
                  </fieldset>
                ),
              )}
              <button type="submit" className={buttonClass}>
                {operatorList.length === 0
                  ? "Buat Operator & 4 Tenant Demo"
                  : "Siapkan Tenant Demo"}
              </button>
            </form>
          ) : (
            <p className="text-sm text-slate-600">
              Halaman ini khusus Operator Platform. Masuk sebagai operator
              untuk membuat/melengkapi tenant demo dari halaman ini.
            </p>
          )}
        </Card>
      </div>
    </>
  );
}
