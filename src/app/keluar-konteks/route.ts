import { NextResponse } from "next/server";
import { createSession, destroySession, getSession } from "@/lib/auth";

// Konteks tenant tidak lagi sah (membership/izin bantuan dicabut atau
// berakhir): buang konteks tenant dari sesi agar tidak terjadi loop.
export async function GET(request: Request): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  await createSession({
    userId: session.userId,
    email: session.email,
    nama: session.nama,
    isOperator: session.isOperator,
  });
  if (session.isOperator) {
    return NextResponse.redirect(
      new URL(
        "/operator?error=" +
          encodeURIComponent(
            "Akses ke tenant berakhir karena izin bantuan dicabut/kedaluwarsa atau keanggotaan tidak aktif.",
          ),
        request.url,
      ),
    );
  }
  await destroySession();
  return NextResponse.redirect(
    new URL(
      "/login?error=" +
        encodeURIComponent(
          "Keanggotaan madrasah Anda tidak aktif. Silakan masuk kembali atau hubungi admin madrasah.",
        ),
      request.url,
    ),
  );
}
